import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { isValidObjectId, loadHydratedAccountData } from '@/lib/account-sync-server';
import { checkRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`account-sync:${session.user.id}`, 30, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many sync requests' }, { status: 429 });
    }

    const data = await loadHydratedAccountData(session.user.id);
    return NextResponse.json(data);
  } catch (error) {
    console.error('Account sync GET error:', error);
    return NextResponse.json({ error: 'Failed to load account data' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`account-sync:${session.user.id}`, 30, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many sync requests' }, { status: 429 });
    }

    const userId = session.user.id;
    const body = await req.json().catch(() => null);

    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const rawCart = Array.isArray((body as { cartItems?: unknown }).cartItems)
        ? ((body as { cartItems: unknown[] }).cartItems)
        : [];
      const rawWishlist = Array.isArray((body as { wishlistProductIds?: unknown }).wishlistProductIds)
        ? ((body as { wishlistProductIds: unknown[] }).wishlistProductIds)
        : [];

      // Merge valid guest cart items into user's DB cart
      const incomingCart = rawCart
        .filter((item): item is { productId: string; variantId: string; quantity: number } => {
          if (!item || typeof item !== 'object') return false;
          const record = item as Record<string, unknown>;
          return (
            isValidObjectId(record.productId) &&
            isValidObjectId(record.variantId) &&
            typeof record.quantity === 'number' &&
            Number.isFinite(record.quantity) &&
            record.quantity > 0
          );
        })
        .slice(0, 50);

      if (incomingCart.length > 0) {
        const variantIds = Array.from(new Set(incomingCart.map((i) => i.variantId)));
        const variants = await prisma.productVariant.findMany({
          where: { id: { in: variantIds } },
          include: { product: { select: { id: true, status: true } } },
        });
        const variantMap = new Map(variants.map((v) => [v.id, v]));

        for (const item of incomingCart) {
          const v = variantMap.get(item.variantId);
          if (!v || v.productId !== item.productId || v.product.status !== 'ACTIVE' || v.stock <= 0) {
            continue;
          }

          const existing = await prisma.cartItem.findUnique({
            where: { userId_variantId: { userId, variantId: item.variantId } },
            select: { id: true, quantity: true },
          });

          const addQty = Math.floor(item.quantity);
          const mergedQty = Math.max(
            1,
            Math.min((existing?.quantity ?? 0) + addQty, v.stock, 99)
          );

          await prisma.cartItem.upsert({
            where: { userId_variantId: { userId, variantId: item.variantId } },
            create: {
              userId,
              productId: item.productId,
              variantId: item.variantId,
              quantity: mergedQty,
            },
            update: { quantity: mergedQty },
          });
        }
      }

      // Merge valid guest wishlist product IDs into user's DB wishlist
      const incomingProductIds = Array.from(
        new Set(rawWishlist.filter((id): id is string => isValidObjectId(id)))
      ).slice(0, 100);

      if (incomingProductIds.length > 0) {
        const activeProducts = await prisma.product.findMany({
          where: { id: { in: incomingProductIds }, status: 'ACTIVE' },
          select: { id: true },
        });

        for (const prod of activeProducts) {
          await prisma.wishlistItem.upsert({
            where: { userId_productId: { userId, productId: prod.id } },
            create: { userId, productId: prod.id },
            update: {},
          });
        }
      }
    }

    const data = await loadHydratedAccountData(userId);
    return NextResponse.json(data);
  } catch (error) {
    console.error('Account sync POST error:', error);
    return NextResponse.json({ error: 'Failed to sync account data' }, { status: 500 });
  }
}

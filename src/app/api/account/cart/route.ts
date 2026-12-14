import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { isValidObjectId } from '@/lib/account-sync-server';
import { checkRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`account-cart:${session.user.id}`, 60, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many cart requests' }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { productId, variantId, quantity, mode } = body as {
      productId?: unknown;
      variantId?: unknown;
      quantity?: unknown;
      mode?: unknown;
    };

    if (!isValidObjectId(productId) || !isValidObjectId(variantId)) {
      return NextResponse.json({ error: 'Invalid product or variant ID' }, { status: 400 });
    }

    const qty = typeof quantity === 'number' && Number.isFinite(quantity) ? Math.floor(quantity) : 1;
    if (qty <= 0) {
      await prisma.cartItem.deleteMany({
        where: { userId: session.user.id, variantId },
      });
      return NextResponse.json({ success: true });
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: { select: { id: true, status: true } } },
    });

    if (!variant || variant.productId !== productId || variant.product.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Product variant not available' }, { status: 404 });
    }

    if (variant.stock <= 0) {
      return NextResponse.json({ error: 'Product variant is out of stock' }, { status: 400 });
    }

    const existing = await prisma.cartItem.findUnique({
      where: { userId_variantId: { userId: session.user.id, variantId } },
      select: { quantity: true },
    });

    const nextQty =
      mode === 'set'
        ? Math.max(1, Math.min(qty, variant.stock, 99))
        : Math.max(1, Math.min((existing?.quantity ?? 0) + qty, variant.stock, 99));

    await prisma.cartItem.upsert({
      where: { userId_variantId: { userId: session.user.id, variantId } },
      create: {
        userId: session.user.id,
        productId,
        variantId,
        quantity: nextQty,
      },
      update: { quantity: nextQty },
    });

    return NextResponse.json({ success: true, quantity: nextQty });
  } catch (error) {
    console.error('Cart POST error:', error);
    return NextResponse.json({ error: 'Failed to update cart' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`account-cart:${session.user.id}`, 60, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many cart requests' }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { variantId, quantity } = body as { variantId?: unknown; quantity?: unknown };
    if (!isValidObjectId(variantId)) {
      return NextResponse.json({ error: 'Invalid variant ID' }, { status: 400 });
    }

    const qty = typeof quantity === 'number' && Number.isFinite(quantity) ? Math.floor(quantity) : 0;
    if (qty <= 0) {
      await prisma.cartItem.deleteMany({
        where: { userId: session.user.id, variantId },
      });
      return NextResponse.json({ success: true });
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      select: {
        id: true,
        productId: true,
        stock: true,
        product: { select: { status: true } },
      },
    });
    if (variant && variant.product && variant.product.status !== 'ACTIVE') {
      await prisma.cartItem.deleteMany({
        where: { userId: session.user.id, variantId },
      });
      return NextResponse.json({ error: 'Product variant not available' }, { status: 400 });
    }
    if (!variant || variant.stock <= 0) {
      await prisma.cartItem.deleteMany({
        where: { userId: session.user.id, variantId },
      });
      return NextResponse.json({ success: true });
    }

    const clamped = Math.max(1, Math.min(qty, variant.stock, 99));
    await prisma.cartItem.upsert({
      where: { userId_variantId: { userId: session.user.id, variantId } },
      create: {
        userId: session.user.id,
        productId: variant.productId,
        variantId,
        quantity: clamped,
      },
      update: { quantity: clamped },
    });

    return NextResponse.json({ success: true, quantity: clamped });
  } catch (error) {
    console.error('Cart PATCH error:', error);
    return NextResponse.json({ error: 'Failed to update cart item' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`account-cart:${session.user.id}`, 60, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many cart requests' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const clearAll = searchParams.get('all') === 'true';
    const queryVariantId = searchParams.get('variantId');

    if (clearAll) {
      await prisma.cartItem.deleteMany({
        where: { userId: session.user.id },
      });
      return NextResponse.json({ success: true });
    }

    const body = await req.json().catch(() => null);
    const variantId =
      queryVariantId ??
      (body && typeof body === 'object' ? (body as { variantId?: unknown }).variantId : undefined);

    if (!isValidObjectId(variantId)) {
      return NextResponse.json({ error: 'Invalid variant ID' }, { status: 400 });
    }

    await prisma.cartItem.deleteMany({
      where: { userId: session.user.id, variantId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Cart DELETE error:', error);
    return NextResponse.json({ error: 'Failed to remove cart item' }, { status: 500 });
  }
}

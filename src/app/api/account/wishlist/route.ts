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

    const rateCheck = await checkRateLimit(`account-wishlist:${session.user.id}`, 60, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many wishlist requests' }, { status: 429 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { productId } = body as { productId?: unknown };
    if (!isValidObjectId(productId)) {
      return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, status: true },
    });

    if (!product || product.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    await prisma.wishlistItem.upsert({
      where: { userId_productId: { userId: session.user.id, productId } },
      create: { userId: session.user.id, productId },
      update: {},
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Wishlist POST error:', error);
    return NextResponse.json({ error: 'Failed to save item to wishlist' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`account-wishlist:${session.user.id}`, 60, 60);
    if (!rateCheck.success) {
      return NextResponse.json({ error: 'Too many wishlist requests' }, { status: 429 });
    }

    const { searchParams } = new URL(req.url);
    const clearAll = searchParams.get('all') === 'true';
    const queryProductId = searchParams.get('productId');

    if (clearAll) {
      await prisma.wishlistItem.deleteMany({
        where: { userId: session.user.id },
      });
      return NextResponse.json({ success: true });
    }

    const body = await req.json().catch(() => null);
    const productId =
      queryProductId ??
      (body && typeof body === 'object' ? (body as { productId?: unknown }).productId : undefined);

    if (!isValidObjectId(productId)) {
      return NextResponse.json({ error: 'Invalid product ID' }, { status: 400 });
    }

    await prisma.wishlistItem.deleteMany({
      where: { userId: session.user.id, productId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Wishlist DELETE error:', error);
    return NextResponse.json({ error: 'Failed to remove item from wishlist' }, { status: 500 });
  }
}

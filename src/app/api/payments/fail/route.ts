import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { failOrderPayment } from '@/lib/payments/settlement';
import { checkRateLimit } from '@/lib/rate-limit';
import { isPrismaMalformedIdError } from '@/lib/prisma-errors';

export async function POST(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`payment-fail:${session.user.id}`, 20, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { orderId, reason, providerPaymentId } = body as {
      orderId?: unknown;
      reason?: unknown;
      providerPaymentId?: unknown;
    };

    if (typeof orderId !== 'string' || !orderId.trim()) {
      return NextResponse.json({ error: 'Order ID required' }, { status: 400 });
    }

    const cleanReason =
      typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 300) : undefined;
    const cleanProviderPaymentId =
      typeof providerPaymentId === 'string' && providerPaymentId.trim()
        ? providerPaymentId.trim().slice(0, 100)
        : null;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true, couponRedemptions: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Enforce ownership before leaking paymentMethod or order status
    if (order.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Only online payment orders can be failed through payment gateway failure endpoint
    if (order.paymentMethod !== 'ONLINE') {
      return NextResponse.json(
        { error: 'Only online payment orders can be failed or cancelled via payment gateway' },
        { status: 400 }
      );
    }

    const nextStatus = cleanReason === 'cancelled' ? 'CANCELLED' : 'FAILED';

    const didTransition = await failOrderPayment({
      order,
      providerPaymentId: cleanProviderPaymentId,
      nextPaymentStatus: nextStatus,
      failureReason: cleanReason || 'Payment cancelled by user',
      historyNote: `Payment ${cleanReason === 'cancelled' ? 'cancelled by user' : 'failed'}: ${
        cleanReason || 'Cancelled'
      }`,
      changedBy: 'CUSTOMER',
      activityReason: cleanReason || 'User cancelled',
    });

    if (!didTransition) {
      const latest = await prisma.order.findUnique({
        where: { id: order.id },
        select: { paymentStatus: true },
      });
      const currentPaymentStatus = latest?.paymentStatus ?? order.paymentStatus;
      if (currentPaymentStatus === 'PAID') {
        return NextResponse.json(
          { error: 'Payment has already been completed and cannot be marked as failed.' },
          { status: 409 }
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Order and payment status updated to cancelled. Stock released.',
    });
  } catch (error) {
    if (isPrismaMalformedIdError(error)) {
      return NextResponse.json({ error: 'Invalid order ID format' }, { status: 400 });
    }
    console.error('Payment failure update error:', error);
    return NextResponse.json({ error: 'Failed to update payment status' }, { status: 500 });
  }
}


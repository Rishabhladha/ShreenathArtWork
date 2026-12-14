import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { getPaymentProvider } from '@/lib/payments';
import { releaseOrderReservation } from '@/lib/payments/reservation';
import { finalizeOnlineOrderConfirmation } from '@/lib/payments/order-confirmation';
import { logActivityEvent } from '@/lib/events';
import { checkRateLimit } from '@/lib/rate-limit';
import { isPrismaMalformedIdError } from '@/lib/prisma-errors';

export async function POST(req: Request) {
  try {
    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`payment-verify:${session.user.id}`, 20, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please try again in a minute.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { orderId, providerOrderId, paymentId, signature } = body as {
      orderId?: unknown;
      providerOrderId?: unknown;
      paymentId?: unknown;
      signature?: unknown;
    };

    if (
      typeof orderId !== 'string' ||
      !orderId.trim() ||
      typeof providerOrderId !== 'string' ||
      !providerOrderId.trim() ||
      typeof paymentId !== 'string' ||
      !paymentId.trim() ||
      typeof signature !== 'string' ||
      !signature.trim()
    ) {
      return NextResponse.json(
        { error: 'Missing payment verification parameters' },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: true,
        couponRedemptions: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Enforce ownership before leaking paymentMethod or order status
    if (order.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Only online payment orders can be verified through gateway
    if (order.paymentMethod !== 'ONLINE') {
      return NextResponse.json(
        { error: 'Only online payment orders can be verified via payment gateway' },
        { status: 400 }
      );
    }

    // Bind providerOrderId to a Payment record belonging to this order
    if (!order.payments.some((p) => p.providerOrderId === providerOrderId)) {
      return NextResponse.json(
        { error: 'Payment order ID does not match this order' },
        { status: 400 }
      );
    }

    // Reject verification if order is already cancelled or payment previously failed
    if (
      order.status === 'CANCELLED' ||
      order.paymentStatus === 'CANCELLED' ||
      order.paymentStatus === 'FAILED'
    ) {
      return NextResponse.json(
        { error: 'Order has already been cancelled or payment failed. Cannot verify payment.' },
        { status: 400 }
      );
    }

    // Idempotency: if already paid, return success immediately
    if (order.paymentStatus === 'PAID') {
      return NextResponse.json({
        success: true,
        message: 'Payment already verified',
        orderNumber: order.orderNumber,
      });
    }

    const provider = getPaymentProvider();
    const verification = await provider.verifyPayment({
      orderId: providerOrderId,
      paymentId,
      signature,
    });

    if (!verification.isValid) {
      // Atomically transition from CREATED -> FAILED/CANCELLED and release stock/coupon once
      const didRollback = await prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: {
            id: order.id,
            paymentStatus: 'CREATED',
            status: { not: 'CANCELLED' },
          },
          data: {
            paymentStatus: 'FAILED',
            status: 'CANCELLED',
          },
        });
        if (claimed.count === 0) return false;

        await releaseOrderReservation(tx, order);

        await tx.payment.updateMany({
          where: { orderId: order.id, providerOrderId },
          data: {
            status: 'FAILED',
            failureReason: 'HMAC signature verification failed',
            providerPaymentId: paymentId,
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: 'CANCELLED',
            note: 'Payment signature verification failed',
            changedBy: 'GATEWAY',
          },
        });

        return true;
      });

      if (didRollback) {
        await logActivityEvent({
          eventType: 'PAYMENT_FAILED',
          userId: order.userId || undefined,
          metadata: { orderNumber: order.orderNumber, reason: 'Signature mismatch' },
        });
      }

      return NextResponse.json(
        { error: 'Invalid payment signature. Payment could not be verified.' },
        { status: 400 }
      );
    }

    // Signature verified: atomically claim CREATED -> PAID/CONFIRMED in transaction
    const didConfirm = await prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          paymentStatus: 'CREATED',
          status: { not: 'CANCELLED' },
        },
        data: {
          paymentStatus: 'PAID',
          status: 'CONFIRMED',
        },
      });
      if (claimed.count === 0) return false;

      await tx.payment.updateMany({
        where: { orderId: order.id, providerOrderId },
        data: {
          status: 'PAID',
          providerPaymentId: paymentId,
          method: verification.method || 'ONLINE',
          fee: verification.fee || 0,
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: 'CONFIRMED',
          note: `Payment verified successfully. Payment ID: ${paymentId}`,
          changedBy: 'GATEWAY',
        },
      });

      return true;
    });

    if (!didConfirm) {
      const latest = await prisma.order.findUnique({
        where: { id: order.id },
        select: { status: true, paymentStatus: true, orderNumber: true },
      });
      if (latest?.paymentStatus === 'PAID' && latest.status !== 'CANCELLED') {
        return NextResponse.json({
          success: true,
          message: 'Payment already verified',
          orderNumber: latest.orderNumber,
        });
      }
      return NextResponse.json(
        { error: 'Order state changed concurrently and cannot be confirmed.' },
        { status: 409 }
      );
    }

    await finalizeOnlineOrderConfirmation(order);

    return NextResponse.json({
      success: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
    });
  } catch (error) {
    if (isPrismaMalformedIdError(error)) {
      return NextResponse.json({ error: 'Invalid order ID format' }, { status: 400 });
    }
    console.error('Payment verification error:', error);
    return NextResponse.json(
      { error: 'An error occurred while verifying your payment' },
      { status: 500 }
    );
  }
}


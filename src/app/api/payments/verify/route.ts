import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { getPaymentProvider } from '@/lib/payments';
import { confirmOrderPayment, failOrderPayment } from '@/lib/payments/settlement';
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
    const matchedPayment = order.payments.find((p) => p.providerOrderId === providerOrderId);
    if (!matchedPayment) {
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

    const provider = getPaymentProvider(matchedPayment.provider);
    const verification = await provider.verifyPayment({
      orderId: providerOrderId,
      paymentId,
      signature,
    });

    if (!verification.isValid) {
      await failOrderPayment({
        order,
        providerOrderId,
        providerPaymentId: paymentId,
        nextPaymentStatus: 'FAILED',
        failureReason: 'HMAC signature verification failed',
        historyNote: 'Payment signature verification failed',
        changedBy: 'GATEWAY',
        activityReason: 'Signature mismatch',
      });

      return NextResponse.json(
        { error: 'Invalid payment signature. Payment could not be verified.' },
        { status: 400 }
      );
    }

    const { confirmed } = await confirmOrderPayment({
      order,
      providerOrderId,
      paymentId,
      method: verification.method,
      fee: verification.fee,
      changedBy: 'GATEWAY',
    });

    if (!confirmed) {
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


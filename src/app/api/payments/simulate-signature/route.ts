import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { resolvePaymentMode } from '@/lib/payments/config';

export async function POST(req: Request) {
  try {
    if (process.env.NODE_ENV === 'production' || resolvePaymentMode() === 'razorpay') {
      return NextResponse.json(
        { error: 'Simulated payment signature endpoint is disabled.' },
        { status: 403 }
      );
    }

    const session = await getServerAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    const { orderId, paymentId } = body as { orderId?: unknown; paymentId?: unknown };

    if (
      typeof orderId !== 'string' ||
      !orderId.trim() ||
      typeof paymentId !== 'string' ||
      !paymentId.trim()
    ) {
      return NextResponse.json({ error: 'Order ID and Payment ID required' }, { status: 400 });
    }

    // Verify orderId matches a pending payment record owned by the caller
    const payment = await prisma.payment.findFirst({
      where: {
        providerOrderId: orderId,
        status: { in: ['CREATED', 'PENDING'] },
      },
      include: {
        order: { select: { userId: true } },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: 'Valid pending payment intent not found for this order ID' },
        { status: 404 }
      );
    }

    if (payment.order?.userId !== session.user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const secret = process.env.SIMULATED_RAZORPAY_SECRET || 'simulated_secret_key_nathdwara_art';
    const data = `${orderId}|${paymentId}`;
    const signature = crypto.createHmac('sha256', secret).update(data).digest('hex');

    return NextResponse.json({ signature });
  } catch {
    return NextResponse.json({ error: 'Failed to generate signature' }, { status: 500 });
  }
}


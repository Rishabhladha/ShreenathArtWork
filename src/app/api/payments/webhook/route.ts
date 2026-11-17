import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getPaymentProvider } from '@/lib/payments';
import { markOrderPaid } from '@/lib/commerce/payment-completion';
import { PaymentStatus } from '@prisma/client';

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature') || '';

    const provider = getPaymentProvider();
    const isValid = provider.verifyWebhook(rawBody, signature);

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventId = event.id || req.headers.get('x-razorpay-event-id') || `evt_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const eventType = event.event;

    // Idempotency check: if eventId was already processed, return 200 OK immediately
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventId },
    });
    if (existingEvent) {
      return NextResponse.json({ status: 'ok', message: 'Webhook event already processed' });
    }

    // Save WebhookEvent record
    await prisma.webhookEvent.create({
      data: {
        eventId,
        eventType,
        payload: rawBody,
        status: 'PROCESSING',
      },
    });

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = event.payload?.payment?.entity;
      const providerOrderId = paymentEntity?.order_id;
      const paymentId = paymentEntity?.id;
      const amount = paymentEntity?.amount;
      const fee = paymentEntity?.fee || 0;
      const method = paymentEntity?.method;

      if (providerOrderId) {
        // Find corresponding order by providerOrderId
        const paymentRecord = await prisma.payment.findFirst({
          where: { providerOrderId },
          include: { order: true },
        });

        if (paymentRecord && paymentRecord.order) {
          await markOrderPaid({
            orderId: paymentRecord.orderId,
            providerPaymentId: paymentId,
            providerOrderId,
            method,
            amount,
            fee,
            source: 'WEBHOOK',
          });
        }
      }
    }

    // Mark event PROCESSED
    await prisma.webhookEvent.update({
      where: { eventId },
      data: { status: 'PROCESSED' },
    });

    return NextResponse.json({ status: 'ok', received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}

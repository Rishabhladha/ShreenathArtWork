import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getPaymentProvider } from '@/lib/payments';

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
    const eventType = event.event;

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = event.payload?.payment?.entity;
      const providerOrderId = paymentEntity?.order_id || event.payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;
      const paymentMethod =
        typeof paymentEntity?.method === 'string' && paymentEntity.method.trim()
          ? paymentEntity.method.trim()
          : undefined;
      const paymentFee = typeof paymentEntity?.fee === 'number' ? paymentEntity.fee : undefined;

      if (providerOrderId && paymentId) {
        const paymentRecord = await prisma.payment.findFirst({
          where: { providerOrderId },
          include: { order: true },
        });

        if (paymentRecord && paymentRecord.order.paymentStatus !== 'PAID') {
          if (paymentRecord.order.paymentMethod === 'COD') {
            return NextResponse.json({ status: 'ok', warning: 'Ignored online webhook for COD order' });
          }

          const amountMismatch =
            typeof paymentEntity?.amount === 'number' &&
            typeof paymentRecord.order.total === 'number' &&
            paymentEntity.amount !== paymentRecord.order.total;

          // If the order or payment intent was already cancelled/superseded, or amount mismatches, do not falsely confirm
          if (
            paymentRecord.status === 'CANCELLED' ||
            paymentRecord.order.status === 'CANCELLED' ||
            paymentRecord.order.paymentStatus === 'CANCELLED' ||
            amountMismatch
          ) {
            await prisma.$transaction(async (tx) => {
              const claimedPayment = await tx.payment.updateMany({
                where: {
                  id: paymentRecord.id,
                  status: { not: 'PAID' },
                },
                data: {
                  status: 'PAID',
                  providerPaymentId: paymentId,
                  ...(paymentMethod !== undefined ? { method: paymentMethod } : {}),
                  ...(paymentFee !== undefined ? { fee: paymentFee } : {}),
                },
              });
              if (claimedPayment.count === 0) return;

              await tx.orderStatusHistory.create({
                data: {
                  orderId: paymentRecord.orderId,
                  status:
                    paymentRecord.order.status === 'CANCELLED' ? 'CANCELLED' : paymentRecord.order.status,
                  note: amountMismatch
                    ? `Payment (${paymentId}) amount mismatch received via Webhook. Requires review or refund.`
                    : `Late payment received (${paymentId}) via Webhook for cancelled order. Requires review or refund.`,
                  changedBy: 'WEBHOOK',
                },
              });
            });
            return NextResponse.json({
              status: 'ok',
              warning: amountMismatch
                ? 'Payment amount mismatch for order'
                : 'Payment captured for cancelled order',
            });
          }

          await prisma.$transaction(async (tx) => {
            const claimedOrder = await tx.order.updateMany({
              where: {
                id: paymentRecord.orderId,
                paymentStatus: { in: ['CREATED', 'PENDING'] },
                status: { not: 'CANCELLED' },
              },
              data: {
                paymentStatus: 'PAID',
                status: 'CONFIRMED',
              },
            });
            if (claimedOrder.count === 0) return;

            await tx.payment.updateMany({
              where: {
                id: paymentRecord.id,
                status: { not: 'PAID' },
              },
              data: {
                status: 'PAID',
                providerPaymentId: paymentId,
                ...(paymentMethod !== undefined ? { method: paymentMethod } : {}),
                ...(paymentFee !== undefined ? { fee: paymentFee } : {}),
              },
            });

            await tx.orderStatusHistory.create({
              data: {
                orderId: paymentRecord.orderId,
                status: 'CONFIRMED',
                note: `Payment marked paid via Webhook (${paymentId})`,
                changedBy: 'WEBHOOK',
              },
            });
          });
        }
      }
    }

    return NextResponse.json({ status: 'ok', received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}


import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getPaymentProvider } from '@/lib/payments';
import { releaseOrderReservation } from '@/lib/payments/reservation';
import { finalizeOnlineOrderConfirmation } from '@/lib/payments/order-confirmation';
import { logActivityEvent } from '@/lib/events';

interface WebhookPaymentEntity {
  id?: unknown;
  order_id?: unknown;
  amount?: unknown;
  currency?: unknown;
  method?: unknown;
  fee?: unknown;
  error_description?: unknown;
  error_reason?: unknown;
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature') || '';

    const provider = getPaymentProvider();
    const isValid = provider.verifyWebhook(rawBody, signature);

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
    }

    let event: {
      event?: unknown;
      payload?: {
        payment?: { entity?: WebhookPaymentEntity };
        order?: { entity?: { id?: unknown } };
      };
    };
    try {
      const parsed = JSON.parse(rawBody);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return NextResponse.json({ error: 'Invalid webhook payload' }, { status: 400 });
      }
      event = parsed as typeof event;
    } catch {
      return NextResponse.json({ error: 'Invalid webhook JSON payload' }, { status: 400 });
    }

    const eventType = event.event;
    const paymentEntity = event.payload?.payment?.entity;
    const orderEntity = event.payload?.order?.entity;
    const providerOrderId =
      typeof paymentEntity?.order_id === 'string' && paymentEntity.order_id.trim()
        ? paymentEntity.order_id.trim()
        : typeof orderEntity?.id === 'string'
          ? orderEntity.id.trim()
          : '';
    const paymentId = typeof paymentEntity?.id === 'string' ? paymentEntity.id.trim() : '';
    const methodStr =
      typeof paymentEntity?.method === 'string' && paymentEntity.method.trim()
        ? paymentEntity.method.trim().toUpperCase()
        : undefined;
    const feeAmount =
      typeof paymentEntity?.fee === 'number' && Number.isFinite(paymentEntity.fee)
        ? Math.round(paymentEntity.fee)
        : undefined;

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      if (providerOrderId && paymentId) {
        const paymentRecord = await prisma.payment.findFirst({
          where: { providerOrderId },
          include: {
            order: {
              include: {
                items: true,
              },
            },
          },
        });

        if (paymentRecord && paymentRecord.order.paymentStatus !== 'PAID') {
          if (paymentRecord.order.paymentMethod === 'COD') {
            return NextResponse.json({ status: 'ok', warning: 'Ignored online webhook for COD order' });
          }

          const expectedAmount =
            typeof paymentRecord.amount === 'number'
              ? paymentRecord.amount
              : typeof paymentRecord.order.total === 'number' && typeof paymentEntity?.amount === 'number'
                ? paymentRecord.order.total
                : null;
          const actualAmount = paymentEntity?.amount;
          const actualCurrency = paymentEntity?.currency;

          if (
            (expectedAmount !== null &&
              (typeof actualAmount !== 'number' ||
                !Number.isInteger(actualAmount) ||
                actualAmount !== expectedAmount)) ||
            (actualCurrency !== undefined &&
              (typeof actualCurrency !== 'string' || actualCurrency.toUpperCase() !== 'INR')) ||
            (typeof paymentRecord.amount === 'number' && actualCurrency === undefined)
          ) {
            console.error('Webhook payment amount/currency mismatch', {
              providerOrderId,
              paymentId,
              expectedAmount,
              actualAmount,
              actualCurrency,
            });
            return NextResponse.json(
              { error: 'Webhook payment amount or currency mismatch' },
              { status: 400 }
            );
          }

          // If the order or payment intent was already cancelled/superseded, do not falsely confirm without inventory
          if (
            paymentRecord.status === 'CANCELLED' ||
            paymentRecord.order.status === 'CANCELLED' ||
            paymentRecord.order.paymentStatus === 'CANCELLED'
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
                  ...(methodStr !== undefined ? { method: methodStr } : {}),
                  ...(feeAmount !== undefined ? { fee: feeAmount } : {}),
                },
              });
              if (claimedPayment.count === 0) return;

              await tx.orderStatusHistory.create({
                data: {
                  orderId: paymentRecord.orderId,
                  status:
                    paymentRecord.order.status === 'CANCELLED' ? 'CANCELLED' : paymentRecord.order.status,
                  note: `Late payment received (${paymentId}) via Webhook for cancelled order. Requires review or refund.`,
                  changedBy: 'WEBHOOK',
                },
              });
            });
            return NextResponse.json({
              status: 'ok',
              warning: 'Payment captured for cancelled order',
            });
          }

          const didConfirm = await prisma.$transaction(async (tx) => {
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
            if (claimedOrder.count === 0) return false;

            await tx.payment.updateMany({
              where: {
                id: paymentRecord.id,
                status: { not: 'PAID' },
              },
              data: {
                status: 'PAID',
                providerPaymentId: paymentId,
                ...(methodStr !== undefined ? { method: methodStr } : {}),
                ...(feeAmount !== undefined ? { fee: feeAmount } : {}),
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

            return true;
          });

          if (didConfirm) {
            await finalizeOnlineOrderConfirmation(paymentRecord.order, {
              swallowEmailErrors: true,
            });
          }
        }
      }
    } else if (eventType === 'payment.failed') {
      if (providerOrderId) {
        const paymentRecord = await prisma.payment.findFirst({
          where: { providerOrderId },
          include: {
            order: {
              include: {
                items: true,
                couponRedemptions: true,
              },
            },
          },
        });

        if (
          paymentRecord &&
          paymentRecord.order.paymentStatus === 'CREATED' &&
          paymentRecord.order.status !== 'CANCELLED'
        ) {
          const rawReason =
            typeof paymentEntity?.error_description === 'string' &&
            paymentEntity.error_description.trim()
              ? paymentEntity.error_description.trim()
              : typeof paymentEntity?.error_reason === 'string' && paymentEntity.error_reason.trim()
                ? paymentEntity.error_reason.trim()
                : 'Payment failed via webhook';
          const failureReason = rawReason.slice(0, 300);

          const didRelease = await prisma.$transaction(async (tx) => {
            const claimedOrder = await tx.order.updateMany({
              where: {
                id: paymentRecord.orderId,
                paymentStatus: 'CREATED',
                status: { not: 'CANCELLED' },
              },
              data: {
                paymentStatus: 'FAILED',
                status: 'CANCELLED',
              },
            });
            if (claimedOrder.count === 0) return false;

            await releaseOrderReservation(tx, paymentRecord.order);

            await tx.payment.updateMany({
              where: {
                id: paymentRecord.id,
                status: { notIn: ['PAID', 'FAILED', 'CANCELLED'] },
              },
              data: {
                status: 'FAILED',
                failureReason,
                ...(paymentId ? { providerPaymentId: paymentId } : {}),
              },
            });

            await tx.orderStatusHistory.create({
              data: {
                orderId: paymentRecord.orderId,
                status: 'CANCELLED',
                note: `Payment failed via Webhook${paymentId ? ` (${paymentId})` : ''}: ${failureReason}`,
                changedBy: 'WEBHOOK',
              },
            });

            return true;
          });

          if (didRelease) {
            await logActivityEvent({
              eventType: 'PAYMENT_FAILED',
              userId: paymentRecord.order.userId || undefined,
              metadata: {
                orderNumber: paymentRecord.order.orderNumber,
                reason: failureReason,
              },
            });
          }
        }
      }
    }

    return NextResponse.json({ status: 'ok', received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}

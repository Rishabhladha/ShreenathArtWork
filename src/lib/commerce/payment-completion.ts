import prisma from '@/lib/prisma';
import { PaymentStatus, OrderStatus } from '@prisma/client';
import { commitStockReservation } from './stock-reservation';
import { generateTaxInvoiceForOrder } from './tax-invoice';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { logActivityEvent } from '@/lib/events';

export interface MarkOrderPaidParams {
  orderId: string;
  providerPaymentId?: string;
  providerOrderId?: string;
  method?: string;
  amount?: number; // in paise
  fee?: number;
  source: 'VERIFY_API' | 'WEBHOOK' | 'RECONCILIATION';
}

/**
 * Authoritative, idempotent payment confirmation engine.
 * Safe to invoke concurrently or multiple times.
 */
export async function markOrderPaid(params: MarkOrderPaidParams) {
  const { orderId, providerPaymentId, providerOrderId, method, amount, fee = 0, source } = params;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: { include: { variant: true, product: true } },
      payments: true,
      invoices: true,
    },
  });

  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  // Idempotency check: if already confirmed and marked PAID, do not re-run stock/invoices
  if (order.paymentStatus === PaymentStatus.PAID) {
    return {
      success: true,
      alreadyPaid: true,
      orderNumber: order.orderNumber,
      orderId: order.id,
    };
  }

  // 1. Commit stock reservations atomically
  await commitStockReservation(order.id, `PAYMENT_${source}`);

  // 2. Update order & payment record
  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: PaymentStatus.PAID,
        status: OrderStatus.CONFIRMED,
      },
    });

    if (providerOrderId || providerPaymentId) {
      const existingPayment = await tx.payment.findFirst({
        where: {
          OR: [
            ...(providerOrderId ? [{ providerOrderId }] : []),
            ...(providerPaymentId ? [{ providerPaymentId }] : []),
            { orderId },
          ],
        },
      });

      if (existingPayment) {
        await tx.payment.update({
          where: { id: existingPayment.id },
          data: {
            status: PaymentStatus.PAID,
            providerPaymentId: providerPaymentId || existingPayment.providerPaymentId,
            method: method || existingPayment.method,
            fee: fee || existingPayment.fee,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId,
            provider: 'razorpay',
            providerOrderId,
            providerPaymentId,
            amount: amount || order.total,
            fee,
            status: PaymentStatus.PAID,
            method: method || 'ONLINE',
          },
        });
      }
    }

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        status: OrderStatus.CONFIRMED,
        note: `Payment confirmed via ${source} (${providerPaymentId || 'N/A'})`,
        changedBy: source,
      },
    });
  });

  // 3. Generate sequential GST tax invoice
  try {
    await generateTaxInvoiceForOrder(order.id);
  } catch (err) {
    console.error('Invoice generation error:', err);
  }

  // 4. Log telemetry activity
  await logActivityEvent({
    eventType: 'PAYMENT_CONFIRMED',
    userId: order.userId || undefined,
    metadata: {
      orderNumber: order.orderNumber,
      total: order.total,
      providerPaymentId,
      source,
    },
  });

  // 5. Send order confirmation email asynchronously
  try {
    let parsedAddress = {
      addressLine1: '',
      city: '',
      state: '',
      postalCode: '',
    };
    try {
      parsedAddress = JSON.parse(order.shippingAddress);
    } catch {
      // fallback
    }

    await sendOrderConfirmationEmail({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      customerEmail: order.customerEmail,
      items: order.items.map((i) => ({
        title: i.titleSnapshot,
        size: i.sizeSnapshot,
        frame: i.frameSnapshot,
        quantity: i.quantity,
        price: i.priceSnapshot,
      })),
      total: order.total,
      paymentMethod: order.paymentMethod === 'COD' ? 'Cash on Delivery' : 'Online Payment (Razorpay Secure)',
      shippingAddress: parsedAddress,
    });
  } catch (emailErr) {
    console.error('Order confirmation email sending failed (non-blocking):', emailErr);
  }

  return {
    success: true,
    alreadyPaid: false,
    orderNumber: order.orderNumber,
    orderId: order.id,
  };
}

import prisma from '@/lib/prisma';
import { releaseOrderReservation } from '@/lib/payments/reservation';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { logActivityEvent } from '@/lib/events';

export interface SettleableOrder {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  total: number;
  items: Array<{
    variantId: string;
    quantity: number;
    titleSnapshot: string;
    sizeSnapshot: string;
    frameSnapshot: string;
    priceSnapshot: number;
  }>;
  couponRedemptions?: Array<{ couponId: string }>;
}

export async function confirmOrderPayment(params: {
  order: SettleableOrder;
  providerOrderId: string;
  paymentId: string;
  method?: string;
  fee?: number;
  changedBy?: string;
}) {
  const { order, providerOrderId, paymentId, method, fee, changedBy = 'GATEWAY' } = params;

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
        method: method || 'ONLINE',
        fee: fee || 0,
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: 'CONFIRMED',
        note: `Payment verified successfully. Payment ID: ${paymentId}`,
        changedBy,
      },
    });

    return true;
  });

  if (!didConfirm) {
    return { confirmed: false as const };
  }

  if (order.userId) {
    await prisma.cartItem?.deleteMany?.({ where: { userId: order.userId } }).catch(() => {});
  }

  let addressSnapshot: {
    addressLine1: string;
    city: string;
    state: string;
    postalCode: string;
  } = { addressLine1: '', city: '', state: '', postalCode: '' };

  try {
    addressSnapshot = JSON.parse(order.shippingAddress);
  } catch {
    // Use fallback empty address snapshot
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
    paymentMethod: 'Online Payment (Razorpay)',
    shippingAddress: addressSnapshot,
  });

  return { confirmed: true as const };
}

export async function failOrderPayment(params: {
  order: SettleableOrder;
  providerOrderId?: string;
  providerPaymentId?: string | null;
  nextPaymentStatus: 'CANCELLED' | 'FAILED';
  failureReason: string;
  historyNote: string;
  changedBy: string;
  activityReason: string;
}) {
  const {
    order,
    providerOrderId,
    providerPaymentId = null,
    nextPaymentStatus,
    failureReason,
    historyNote,
    changedBy,
    activityReason,
  } = params;

  const didTransition = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id: order.id,
        paymentStatus: 'CREATED',
        status: { not: 'CANCELLED' },
      },
      data: {
        paymentStatus: nextPaymentStatus,
        status: 'CANCELLED',
      },
    });
    if (claimed.count === 0) return false;

    await releaseOrderReservation(tx, order);

    await tx.payment.updateMany({
      where: providerOrderId
        ? { orderId: order.id, providerOrderId }
        : { orderId: order.id },
      data: {
        status: nextPaymentStatus,
        failureReason,
        providerPaymentId,
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        status: 'CANCELLED',
        note: historyNote,
        changedBy,
      },
    });

    return true;
  });

  if (didTransition) {
    await logActivityEvent({
      eventType: 'PAYMENT_FAILED',
      userId: order.userId || undefined,
      metadata: { orderNumber: order.orderNumber, reason: activityReason },
    });
  }

  return didTransition;
}

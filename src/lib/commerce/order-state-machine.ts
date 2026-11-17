import { OrderStatus, PaymentStatus } from '@prisma/client';
import prisma from '@/lib/prisma';
import { logActivityEvent } from '@/lib/events';

// Authorized State Machine Transitions
export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: [OrderStatus.CONFIRMED, OrderStatus.CANCELLED],
  PLACED: [OrderStatus.CONFIRMED, OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  CONFIRMED: [OrderStatus.PROCESSING, OrderStatus.PACKED, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.PACKED, OrderStatus.CANCELLED],
  PACKED: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED],
  OUT_FOR_DELIVERY: [OrderStatus.DELIVERED],
  DELIVERED: [OrderStatus.RETURN_REQUESTED],
  RETURN_REQUESTED: [OrderStatus.RETURNED, OrderStatus.REFUNDED, OrderStatus.DELIVERED], // delivered = rejection of return
  RETURNED: [OrderStatus.REFUNDED],
  REFUNDED: [],
  CANCELLED: [],
};

export const ORDER_STATUS_FLOW = ALLOWED_ORDER_TRANSITIONS;

export class InvalidStateTransitionError extends Error {
  constructor(public currentStatus: OrderStatus, public targetStatus: OrderStatus) {
    super(`Illegal order status transition from ${currentStatus} to ${targetStatus}`);
    this.name = 'InvalidStateTransitionError';
  }
}

export function isValidOrderTransition(current: OrderStatus, target: OrderStatus): boolean {
  if (current === target) return true;
  const allowed = ALLOWED_ORDER_TRANSITIONS[current] || [];
  return allowed.includes(target);
}

export const canTransitionOrderStatus = isValidOrderTransition;

export function shouldRestockOnStatusChange(current: OrderStatus, target: OrderStatus): boolean {
  if (target === OrderStatus.CANCELLED && current !== OrderStatus.CANCELLED && current !== OrderStatus.PENDING_PAYMENT) {
    return true;
  }
  if (target === OrderStatus.RETURNED) {
    return true;
  }
  return false;
}

export async function transitionOrderStatus(params: {
  orderId: string;
  targetStatus: OrderStatus;
  changedBy: string;
  note?: string;
  courierName?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  delayNote?: string;
}) {
  const { orderId, targetStatus, changedBy, note, courierName, trackingNumber, trackingUrl, delayNote } = params;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, reservations: true },
  });

  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }

  if (!isValidOrderTransition(order.status, targetStatus)) {
    throw new InvalidStateTransitionError(order.status, targetStatus);
  }

  return await prisma.$transaction(async (tx) => {
    // 1. If transitioning to CANCELLED, release stock or restore committed stock
    if (targetStatus === OrderStatus.CANCELLED && order.status !== OrderStatus.CANCELLED) {
      for (const item of order.items) {
        // If order was already paid/confirmed, stock was decremented from physical count -> increment back
        if (order.paymentStatus === PaymentStatus.PAID) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });

          await tx.inventoryMovement.create({
            data: {
              variantId: item.variantId,
              change: item.quantity,
              previousStock: 0,
              newStock: item.quantity,
              reason: `Restocked due to Order ${order.orderNumber} cancellation`,
              adminEmail: changedBy,
              orderId: order.id,
            },
          });
        }
      }

      // Release any active reservations
      await tx.stockReservation.updateMany({
        where: { orderId: order.id, status: 'ACTIVE' },
        data: { status: 'RELEASED' },
      });
    }

    // 2. Update Order
    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: {
        status: targetStatus,
        ...(courierName ? { courierName } : {}),
        ...(trackingNumber ? { trackingNumber } : {}),
        ...(trackingUrl ? { trackingUrl } : {}),
        ...(delayNote ? { delayNote } : {}),
      },
    });

    // 3. Record Audit Status History
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        status: targetStatus,
        note: note || `Order moved to ${targetStatus} by ${changedBy}`,
        changedBy,
      },
    });

    return updatedOrder;
  });
}

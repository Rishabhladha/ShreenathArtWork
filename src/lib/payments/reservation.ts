import { Prisma, PrismaClient } from '@prisma/client';

const DEFAULT_RESERVATION_TTL_MINUTES = 30;
const parsedTtlMinutes = Number(process.env.ORDER_RESERVATION_TTL_MINUTES);

export const ORDER_RESERVATION_TTL_MS =
  Number.isFinite(parsedTtlMinutes) && parsedTtlMinutes > 0
    ? Math.round(parsedTtlMinutes * 60_000)
    : DEFAULT_RESERVATION_TTL_MINUTES * 60_000;

export interface ReleasableOrder {
  id: string;
  items: Array<{ variantId: string; quantity: number }>;
  couponRedemptions?: Array<{ couponId: string }>;
}

export interface ReleaseExpiredReservationsOptions {
  ttlMs?: number;
  limit?: number;
  now?: Date;
}

export async function releaseOrderReservation(
  tx: Prisma.TransactionClient,
  order: ReleasableOrder
): Promise<void> {
  const quantitiesByVariant = new Map<string, number>();
  for (const item of order.items) {
    if (item.quantity <= 0) continue;
    quantitiesByVariant.set(
      item.variantId,
      (quantitiesByVariant.get(item.variantId) ?? 0) + item.quantity
    );
  }

  for (const [variantId, quantity] of quantitiesByVariant.entries()) {
    await tx.productVariant.update({
      where: { id: variantId },
      data: { stock: { increment: quantity } },
    });
  }

  const redemptions =
    order.couponRedemptions ??
    (await tx.couponRedemption.findMany({
      where: { orderId: order.id },
      select: { couponId: true },
    }));

  if (redemptions.length > 0) {
    for (const red of redemptions) {
      await tx.coupon.updateMany({
        where: { id: red.couponId, usageCount: { gt: 0 } },
        data: { usageCount: { decrement: 1 } },
      });
    }

    await tx.couponRedemption.deleteMany({
      where: { orderId: order.id },
    });
  }
}

/**
 * Releases stock and coupon reservations for abandoned ONLINE orders whose
 * payment remains in CREATED past the reservation TTL.
 */
export async function releaseExpiredOrderReservations(
  prismaClient: PrismaClient,
  options?: ReleaseExpiredReservationsOptions
): Promise<number> {
  if (typeof prismaClient.order?.findMany !== 'function') {
    return 0;
  }

  const ttlMs = options?.ttlMs ?? ORDER_RESERVATION_TTL_MS;
  const limit = options?.limit ?? 20;
  const now = options?.now ?? new Date();
  const cutoff = new Date(now.getTime() - ttlMs);

  const staleOrders = await prismaClient.order.findMany({
    where: {
      paymentMethod: 'ONLINE',
      paymentStatus: 'CREATED',
      status: { not: 'CANCELLED' },
      createdAt: { lt: cutoff },
    },
    include: {
      items: { select: { variantId: true, quantity: true } },
      couponRedemptions: { select: { couponId: true } },
    },
    orderBy: { createdAt: 'asc' },
    take: limit,
  });

  if (!Array.isArray(staleOrders) || staleOrders.length === 0) {
    return 0;
  }

  let releasedCount = 0;

  for (const staleOrder of staleOrders) {
    const didRelease = await prismaClient.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: {
          id: staleOrder.id,
          paymentMethod: 'ONLINE',
          paymentStatus: 'CREATED',
          status: { not: 'CANCELLED' },
        },
        data: {
          paymentStatus: 'FAILED',
          status: 'CANCELLED',
        },
      });
      if (claimed.count === 0) return false;

      await releaseOrderReservation(tx, staleOrder);

      await tx.payment.updateMany({
        where: {
          orderId: staleOrder.id,
          status: { in: ['CREATED', 'PENDING'] },
        },
        data: {
          status: 'FAILED',
          failureReason: 'Payment reservation expired',
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: staleOrder.id,
          status: 'CANCELLED',
          note: 'Payment reservation expired; stock and coupon reservation released.',
          changedBy: 'SYSTEM',
        },
      });

      return true;
    });

    if (didRelease) {
      releasedCount += 1;
    }
  }

  return releasedCount;
}

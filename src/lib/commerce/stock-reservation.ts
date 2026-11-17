import prisma from '@/lib/prisma';

export interface ReservationItem {
  variantId: string;
  quantity: number;
}

export class InsufficientStockError extends Error {
  constructor(public variantId: string, public requested: number, public available: number) {
    super(`Insufficient available stock for variant ${variantId}. Requested: ${requested}, Available: ${available}`);
    this.name = 'InsufficientStockError';
  }
}

/**
 * Atomically reserves stock for checkout items with a 15-minute expiration.
 * Guarantees no overselling even under heavy concurrent buyer traffic.
 */
export async function reserveStockForOrder(
  items: ReservationItem[],
  orderId: string,
  durationMinutes = 15
): Promise<{ success: boolean; expiresAt: Date; reservationIds: string[] }> {
  const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
  const reservationIds: string[] = [];

  // Group requested quantities by variantId
  const qtyMap = new Map<string, number>();
  for (const item of items) {
    qtyMap.set(item.variantId, (qtyMap.get(item.variantId) || 0) + item.quantity);
  }

  // Execute atomic conditional updates inside a transaction
  await prisma.$transaction(async (tx) => {
    for (const [variantId, qty] of qtyMap.entries()) {
      const variant = await tx.productVariant.findUnique({
        where: { id: variantId },
      });

      if (!variant) {
        throw new Error(`Variant ${variantId} no longer exists`);
      }

      const available = variant.stock - (variant.reserved || 0);
      if (available < qty) {
        throw new InsufficientStockError(variantId, qty, Math.max(0, available));
      }

      // Optimistic concurrency control using stock & reserved snapshot
      const updateResult = await tx.productVariant.updateMany({
        where: {
          id: variantId,
          stock: variant.stock,
          reserved: variant.reserved,
        },
        data: {
          reserved: { increment: qty },
        },
      });

      if (updateResult.count === 0) {
        // Concurrent reservation collided; throw error so transaction retries or aborts safely
        throw new Error(`Concurrency race condition detected for variant ${variantId}. Please retry.`);
      }

      // Create StockReservation entry
      const resRecord = await tx.stockReservation.create({
        data: {
          variantId,
          orderId,
          quantity: qty,
          expiresAt,
          status: 'ACTIVE',
        },
      });

      reservationIds.push(resRecord.id);
    }
  });

  return { success: true, expiresAt, reservationIds };
}

/**
 * Commits stock reservation upon successful payment capture.
 * Physically decrements stock count and releases reserved hold.
 */
export async function commitStockReservation(orderId: string, adminOrSystemEmail = 'SYSTEM') {
  await prisma.$transaction(async (tx) => {
    const reservations = await tx.stockReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
      include: { variant: true },
    });

    for (const res of reservations) {
      // Physically decrement stock, decrement reserved
      const updatedVariant = await tx.productVariant.update({
        where: { id: res.variantId },
        data: {
          stock: { decrement: res.quantity },
          reserved: { decrement: res.quantity },
        },
      });

      // Mark reservation committed
      await tx.stockReservation.update({
        where: { id: res.id },
        data: { status: 'COMMITTED' },
      });

      // Record permanent InventoryMovement
      await tx.inventoryMovement.create({
        data: {
          variantId: res.variantId,
          change: -res.quantity,
          previousStock: updatedVariant.stock + res.quantity,
          newStock: updatedVariant.stock,
          reason: `Sale order payment captured (Order ${orderId})`,
          adminEmail: adminOrSystemEmail,
          orderId,
        },
      });
    }
  });
}

/**
 * Releases active reservations back to available stock if payment fails or expires.
 */
export async function releaseStockReservation(orderId: string) {
  await prisma.$transaction(async (tx) => {
    const reservations = await tx.stockReservation.findMany({
      where: { orderId, status: 'ACTIVE' },
    });

    for (const res of reservations) {
      await tx.productVariant.update({
        where: { id: res.variantId },
        data: {
          reserved: { decrement: res.quantity },
        },
      });

      await tx.stockReservation.update({
        where: { id: res.id },
        data: { status: 'RELEASED' },
      });
    }
  });
}

/**
 * Background / Cron worker to clean up expired reservations.
 * Releases hold on all reservations past their expiresAt timestamp.
 */
export async function cleanupExpiredReservations(): Promise<{ releasedCount: number }> {
  const now = new Date();
  const expired = await prisma.stockReservation.findMany({
    where: {
      status: 'ACTIVE',
      expiresAt: { lt: now },
    },
  });

  let releasedCount = 0;
  for (const res of expired) {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.productVariant.update({
          where: { id: res.variantId },
          data: {
            reserved: { decrement: res.quantity },
          },
        });

        await tx.stockReservation.update({
          where: { id: res.id },
          data: { status: 'EXPIRED' },
        });

        // If order is still PENDING_PAYMENT, update to CANCELLED
        if (res.orderId) {
          await tx.order.updateMany({
            where: { id: res.orderId, status: 'PENDING_PAYMENT' },
            data: { status: 'CANCELLED', paymentStatus: 'FAILED' },
          });
        }
      });
      releasedCount++;
    } catch (err) {
      console.error(`Failed to release expired reservation ${res.id}:`, err);
    }
  }

  return { releasedCount };
}

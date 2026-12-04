import { Prisma } from '@prisma/client';

export interface ReleasableOrder {
  id: string;
  items: Array<{ variantId: string; quantity: number }>;
  couponRedemptions?: Array<{ couponId: string }>;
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

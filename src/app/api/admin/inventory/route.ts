import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';

export async function POST(req: Request) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { variantId, newStock, reason } = body;

    if (!variantId || newStock === undefined || newStock < 0) {
      return NextResponse.json({ error: 'Valid variant ID and non-negative stock required' }, { status: 400 });
    }

    const previous = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!previous) {
      return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
    }

    const nextStock = parseInt(newStock, 10);
    const diff = nextStock - previous.stock;

    const updated = await prisma.$transaction(async (tx) => {
      const v = await tx.productVariant.update({
        where: { id: variantId },
        data: { stock: nextStock },
      });

      // Record in InventoryMovement audit table
      await tx.inventoryMovement.create({
        data: {
          variantId,
          change: diff,
          previousStock: previous.stock,
          newStock: nextStock,
          reason: `MANUAL_ADJUSTMENT: ${reason || 'Workshop stock count adjustment'}`,
          adminEmail: session.user.email || 'admin',
        },
      });

      return v;
    });

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'ADJUST_STOCK',
      entity: 'ProductVariant',
      entityId: variantId,
      details: {
        product: previous.product.title,
        sku: previous.sku,
        previousStock: previous.stock,
        newStock: updated.stock,
        diff,
        reason: reason || 'Manual workshop count adjustment',
      },
    });

    return NextResponse.json({ success: true, variant: updated });
  } catch (error) {
    console.error('Stock adjustment error:', error);
    return NextResponse.json({ error: 'Failed to adjust stock' }, { status: 500 });
  }
}

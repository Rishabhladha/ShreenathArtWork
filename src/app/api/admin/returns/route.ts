import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';
import { getPaymentProvider } from '@/lib/payments';

export async function GET(req: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');

  const where: Record<string, unknown> = {};
  if (status) {
    where.status = status;
  }

  const returns = await prisma.return.findMany({
    where,
    include: {
      order: {
        include: {
          payments: true,
        },
      },
      items: {
        include: {
          orderItem: true,
        },
      },
      user: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ returns });
}

export async function PUT(req: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { id, action, adminResponse, refundAmount } = body;

    if (!id || !action) {
      return NextResponse.json({ error: 'Return ID and action required' }, { status: 400 });
    }

    const ret = await prisma.return.findUnique({
      where: { id },
      include: {
        order: {
          include: { payments: true, refunds: true },
        },
        items: {
          include: { orderItem: true },
        },
      },
    });

    if (!ret) {
      return NextResponse.json({ error: 'Return request not found' }, { status: 404 });
    }

    // Actions: approve, mark_picked_up, mark_received, execute_refund, reject
    if (action === 'approve') {
      const updated = await prisma.return.update({
        where: { id },
        data: {
          status: 'APPROVED',
          adminResponse: adminResponse || 'Return approved. Reverse courier pickup scheduled.',
        },
      });

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'APPROVE_RETURN',
        entity: 'Return',
        entityId: id,
      });

      return NextResponse.json({ success: true, return: updated });
    }

    if (action === 'mark_picked_up') {
      const updated = await prisma.return.update({
        where: { id },
        data: {
          status: 'PICKED_UP',
          adminResponse: adminResponse || 'Artwork reverse-picked up by courier.',
        },
      });

      return NextResponse.json({ success: true, return: updated });
    }

    if (action === 'mark_received') {
      // Restock returned items back to workshop inventory
      await prisma.$transaction(async (tx) => {
        for (const item of ret.items) {
          await tx.productVariant.update({
            where: { id: item.orderItem.variantId },
            data: { stock: { increment: item.quantity } },
          });

          await tx.inventoryMovement.create({
            data: {
              variantId: item.orderItem.variantId,
              change: item.quantity,
              previousStock: 0,
              newStock: item.quantity,
              reason: `RETURN_RESTOCK: Returned artwork inspected from Order #${ret.orderId}`,
              adminEmail: session.user.email || 'admin',
              orderId: ret.orderId,
            },
          });
        }

        await tx.return.update({
          where: { id },
          data: {
            status: 'RECEIVED',
            adminResponse: adminResponse || 'Artwork received and inspected at gallery studio.',
          },
        });
      });

      return NextResponse.json({ success: true, message: 'Artwork received and restocked' });
    }

    if (action === 'execute_refund') {
      const amount = refundAmount ? parseInt(refundAmount, 10) : ret.refundAmount || ret.order.total;

      let refundId = `rfnd_RET_${Date.now()}`;
      let refundStatus = 'SUCCESS';

      const onlinePayment = ret.order.payments.find((p) => p.providerPaymentId);
      if (onlinePayment?.providerPaymentId && ret.order.paymentMethod === 'ONLINE') {
        const provider = getPaymentProvider();
        const res = await provider.refund(onlinePayment.providerPaymentId, amount);
        refundId = res.refundId;
        refundStatus = res.status;
      }

      await prisma.$transaction(async (tx) => {
        await tx.return.update({
          where: { id },
          data: {
            status: 'REFUNDED',
            refundAmount: amount,
            adminResponse: `Refund of Rs ${Math.round(amount / 100)} executed via ${ret.order.paymentMethod}. Ref: ${refundId}`,
          },
        });

        await tx.order.update({
          where: { id: ret.orderId },
          data: {
            status: 'REFUNDED',
            paymentStatus: 'REFUNDED',
          },
        });

        await tx.refund.create({
          data: {
            orderId: ret.orderId,
            paymentId: onlinePayment?.id || null,
            amount,
            reason: `Return #${ret.id} refund: ${ret.reason}`,
            status: refundStatus,
            providerRefundId: refundId,
          },
        });
      });

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'EXECUTE_RETURN_REFUND',
        entity: 'Return',
        entityId: id,
        details: { refundId, amount },
      });

      return NextResponse.json({ success: true, message: 'Refund completed successfully' });
    }

    if (action === 'reject') {
      const updated = await prisma.return.update({
        where: { id },
        data: {
          status: 'REJECTED',
          adminResponse: adminResponse || 'Return request does not meet gallery policy criteria.',
        },
      });

      return NextResponse.json({ success: true, return: updated });
    }

    return NextResponse.json({ error: 'Unrecognized return action' }, { status: 400 });
  } catch (error) {
    console.error('Admin return update error:', error);
    return NextResponse.json({ error: 'Failed to process return action' }, { status: 500 });
  }
}

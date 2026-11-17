import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { markOrderPaid } from '@/lib/commerce/payment-completion';
import { logAuditAction } from '@/lib/audit';

export async function GET() {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // 1. Payments marked PAID where order status is not PAID
  const unreconciledPaidPayments = await prisma.payment.findMany({
    where: {
      status: 'PAID',
      order: {
        paymentStatus: { not: 'PAID' },
      },
    },
    include: { order: true },
  });

  // 2. Orders marked PAID where no PAID payment record exists
  const paidOrdersWithoutPayment = await prisma.order.findMany({
    where: {
      paymentStatus: 'PAID',
      payments: {
        none: { status: 'PAID' },
      },
    },
    include: { payments: true },
  });

  const discrepancies = [
    ...unreconciledPaidPayments.map((p) => ({
      id: `p-${p.id}`,
      type: 'PAYMENT_PAID_ORDER_UNPAID',
      orderId: p.orderId,
      orderNumber: p.order.orderNumber,
      amount: p.amount,
      paymentId: p.id,
      providerPaymentId: p.providerPaymentId,
      description: `Payment ${p.providerPaymentId || p.id} is PAID, but order is ${p.order.paymentStatus}`,
    })),
    ...paidOrdersWithoutPayment.map((o) => ({
      id: `o-${o.id}`,
      type: 'ORDER_PAID_NO_PAYMENT_RECORD',
      orderId: o.id,
      orderNumber: o.orderNumber,
      amount: o.total,
      paymentId: null,
      providerPaymentId: null,
      description: `Order ${o.orderNumber} is marked PAID, but no matching PAID payment row exists`,
    })),
  ];

  return NextResponse.json({
    discrepanciesCount: discrepancies.length,
    discrepancies,
  });
}

export async function POST(req: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { orderId, paymentId } = body;

    let fixedCount = 0;

    if (orderId && paymentId) {
      const payment = await prisma.payment.findUnique({
        where: { id: paymentId },
        include: { order: true },
      });

      if (payment && payment.status === 'PAID') {
        await markOrderPaid({
          orderId: payment.orderId,
          providerPaymentId: payment.providerPaymentId || payment.id,
          providerOrderId: payment.providerOrderId || undefined,
          method: payment.method || 'ONLINE',
          source: 'RECONCILIATION',
        });
        fixedCount++;
      }
    } else {
      // Auto-fix all unreconciled payments
      const unreconciled = await prisma.payment.findMany({
        where: {
          status: 'PAID',
          order: {
            paymentStatus: { not: 'PAID' },
          },
        },
      });

      for (const p of unreconciled) {
        await markOrderPaid({
          orderId: p.orderId,
          providerPaymentId: p.providerPaymentId || p.id,
          providerOrderId: p.providerOrderId || undefined,
          method: p.method || 'ONLINE',
          source: 'RECONCILIATION',
        });
        fixedCount++;
      }
    }

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'RECONCILE_PAYMENTS',
      entity: 'Payment',
      entityId: orderId || 'batch',
      details: { fixedCount },
    });

    return NextResponse.json({ success: true, fixedCount });
  } catch (error) {
    console.error('Reconcile error:', error);
    return NextResponse.json({ error: 'Failed to reconcile payments' }, { status: 500 });
  }
}

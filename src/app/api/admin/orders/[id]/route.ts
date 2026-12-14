import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { getPaymentProvider } from '@/lib/payments';
import { logAuditAction } from '@/lib/audit';
import { orderStatusUpdateSchema } from '@/lib/validators';
import { isPrismaMalformedIdError } from '@/lib/prisma-errors';

interface RouteProps {
  params: Promise<{ id: string }>;
}

class RefundValidationError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function PUT(req: Request, { params }: RouteProps) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { action, internalNotes, refundAmount, reason } = body as {
    action?: unknown;
    internalNotes?: unknown;
    refundAmount?: unknown;
    reason?: unknown;
  };

  try {
    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true, payments: true, refunds: true },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Action: Update Order Status
    if (action === 'update_status') {
      const parsed = orderStatusUpdateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || 'Invalid order status update payload.' },
          { status: 400 }
        );
      }

      const {
        status: nextStatus,
        courierName: nextCourier,
        trackingNumber: nextTracking,
        note: statusNote,
      } = parsed.data;

      const txResult = await prisma.$transaction(async (tx) => {
        if (nextStatus === 'CANCELLED') {
          const claimed = await tx.order.updateMany({
            where: { id, status: { not: 'CANCELLED' } },
            data: {
              status: 'CANCELLED',
              courierName: nextCourier !== undefined ? nextCourier : order.courierName,
              trackingNumber: nextTracking !== undefined ? nextTracking : order.trackingNumber,
            },
          });

          if (claimed.count === 0) {
            return {
              alreadyCancelled: true as const,
              cannotTransitionCancelled: false as const,
              order: null,
            };
          }

          const quantitiesByVariant = new Map<string, number>();
          for (const item of order.items) {
            if (item.quantity <= 0) continue;
            quantitiesByVariant.set(
              item.variantId,
              (quantitiesByVariant.get(item.variantId) ?? 0) + item.quantity
            );
          }

          for (const [variantId, qty] of quantitiesByVariant.entries()) {
            await tx.productVariant.update({
              where: { id: variantId },
              data: { stock: { increment: qty } },
            });
          }

          if (tx.couponRedemption?.findMany) {
            const redemptions = await tx.couponRedemption.findMany({
              where: { orderId: id },
              select: { couponId: true },
            });
            if (redemptions && redemptions.length > 0) {
              for (const red of redemptions) {
                await tx.coupon.updateMany({
                  where: { id: red.couponId, usageCount: { gt: 0 } },
                  data: { usageCount: { decrement: 1 } },
                });
              }
              await tx.couponRedemption.deleteMany({
                where: { orderId: id },
              });
            }
          }

          await tx.orderStatusHistory.create({
            data: {
              orderId: id,
              status: 'CANCELLED',
              note:
                statusNote ||
                `Status updated by ${session.user.name || session.user.email}${
                  nextTracking ? ` (Tracking: ${nextTracking})` : ''
                }`,
              changedBy: session.user.email || 'ADMIN',
            },
          });

          const updatedOrder = await tx.order.findUnique({ where: { id } });
          return {
            alreadyCancelled: false as const,
            cannotTransitionCancelled: false as const,
            order: updatedOrder,
          };
        }

        const claimed = await tx.order.updateMany({
          where: { id, status: { not: 'CANCELLED' } },
          data: {
            status: nextStatus,
            courierName: nextCourier !== undefined ? nextCourier : order.courierName,
            trackingNumber: nextTracking !== undefined ? nextTracking : order.trackingNumber,
          },
        });

        if (claimed.count === 0) {
          return {
            alreadyCancelled: false as const,
            cannotTransitionCancelled: true as const,
            order: null,
          };
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            status: nextStatus,
            note:
              statusNote ||
              `Status updated by ${session.user.name || session.user.email}${
                nextTracking ? ` (Tracking: ${nextTracking})` : ''
              }`,
            changedBy: session.user.email || 'ADMIN',
          },
        });

        const updatedOrder = await tx.order.findUnique({ where: { id } });
        return {
          alreadyCancelled: false as const,
          cannotTransitionCancelled: false as const,
          order: updatedOrder,
        };
      });

      if (txResult.alreadyCancelled) {
        return NextResponse.json({ error: 'Order is already cancelled.' }, { status: 400 });
      }

      if (txResult.cannotTransitionCancelled) {
        return NextResponse.json(
          { error: 'Cancelled orders cannot transition to another status' },
          { status: 400 }
        );
      }

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'UPDATE_ORDER_STATUS',
        entity: 'Order',
        entityId: id,
        details: { status: nextStatus, orderNumber: order.orderNumber },
      });

      return NextResponse.json({ success: true, order: txResult.order });
    }

    // Action: Mark COD Order as Paid on Delivery
    if (action === 'mark_cod_paid') {
      if (order.paymentMethod !== 'COD') {
        return NextResponse.json(
          { error: 'Only Cash on Delivery orders can be marked as COD paid.' },
          { status: 400 }
        );
      }
      if (order.status === 'CANCELLED') {
        return NextResponse.json(
          { error: 'Cancelled orders cannot be marked as paid or delivered.' },
          { status: 400 }
        );
      }
      if (order.paymentStatus === 'PAID') {
        return NextResponse.json(
          { error: 'This order is already marked as paid.' },
          { status: 400 }
        );
      }

      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.order.updateMany({
          where: {
            id,
            paymentMethod: 'COD',
            status: { not: 'CANCELLED' },
            paymentStatus: { not: 'PAID' },
          },
          data: { paymentStatus: 'PAID', status: 'DELIVERED' },
        });
        if (claimed.count === 0) {
          throw new RefundValidationError(409, 'Order state changed and cannot be marked as COD paid.');
        }

        await tx.payment.create({
          data: {
            orderId: id,
            provider: 'cash_on_delivery',
            amount: order.total,
            status: 'PAID',
            method: 'COD',
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            status: 'DELIVERED',
            note: 'Cash on delivery payment collected and order delivered.',
            changedBy: session.user.email || 'ADMIN',
          },
        });

        return tx.order.findUnique({ where: { id } });
      });

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'MARK_COD_PAID',
        entity: 'Order',
        entityId: id,
        details: { orderNumber: order.orderNumber, amount: order.total },
      });

      return NextResponse.json({ success: true, order: updated });
    }

    // Action: Issue Refund (Simulated, Real Razorpay, or COD Manual)
    if (action === 'issue_refund') {
      let requestedAmount: number | null = null;
      if (refundAmount !== undefined && refundAmount !== null && refundAmount !== '') {
        const parsedAmount =
          typeof refundAmount === 'number' ? refundAmount : Number(String(refundAmount).trim());
        if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
          return NextResponse.json(
            { error: 'Refund amount must be greater than zero.' },
            { status: 400 }
          );
        }
        requestedAmount = parsedAmount;
      }

      const cleanReason =
        typeof reason === 'string' && reason.trim() ? reason.trim() : 'Admin initiated refund';

      // Step 1: Validate refundable balance and record a PENDING refund atomically
      const step1 = await prisma.$transaction(async (tx) => {
        const freshOrder = await tx.order.findUnique({
          where: { id },
          include: { refunds: true, payments: true },
        });

        if (!freshOrder) {
          throw new RefundValidationError(404, 'Order not found');
        }

        if (
          freshOrder.paymentStatus !== 'PAID' &&
          freshOrder.paymentStatus !== 'PARTIALLY_REFUNDED'
        ) {
          throw new RefundValidationError(
            400,
            'Cannot issue a refund for an unpaid or cancelled order.'
          );
        }

        const totalAlreadyRefunded = freshOrder.refunds
          .filter((r) => r.status === 'SUCCESS' || r.status === 'PENDING')
          .reduce((sum, r) => sum + r.amount, 0);

        const maxRefundable = freshOrder.total - totalAlreadyRefunded;
        if (maxRefundable <= 0) {
          throw new RefundValidationError(400, 'This order has already been fully refunded.');
        }

        const amountToRefund = requestedAmount !== null ? requestedAmount : maxRefundable;
        if (amountToRefund > maxRefundable) {
          throw new RefundValidationError(
            400,
            `Refund amount cannot exceed remaining refundable balance of Rs ${Math.round(
              maxRefundable / 100
            )}.`
          );
        }

        // Touch order row to serialize concurrent MongoDB refund transactions
        await tx.order.update({
          where: { id },
          data: { updatedAt: new Date() },
        });

        const onlinePayment =
          freshOrder.payments.find((p) => p.status === 'PAID' && p.providerPaymentId) ||
          freshOrder.payments.find(
            (p) => p.status !== 'FAILED' && p.status !== 'CANCELLED' && p.providerPaymentId
          );

        const pendingRefund = await tx.refund.create({
          data: {
            orderId: id,
            paymentId: onlinePayment?.id || freshOrder.payments[0]?.id || null,
            amount: amountToRefund,
            reason: cleanReason,
            status: 'PENDING',
          },
        });

        return {
          pendingRefund,
          amountToRefund,
          onlinePayment,
          paymentMethod: freshOrder.paymentMethod,
          orderTotal: freshOrder.total,
          orderStatus: freshOrder.status,
        };
      });

      // Step 2: Execute payment gateway refund outside DB transaction
      let refundId = `rfnd_MANUAL_${crypto.randomBytes(6).toString('hex')}`;
      const refundStatus = 'SUCCESS';

      if (step1.onlinePayment?.providerPaymentId && step1.paymentMethod === 'ONLINE') {
        try {
          const provider = getPaymentProvider(step1.onlinePayment.provider);
          const refundResult = await provider.refund(
            step1.onlinePayment.providerPaymentId,
            step1.amountToRefund
          );
          if (!refundResult.success) {
            await prisma.refund.update({
              where: { id: step1.pendingRefund.id },
              data: { status: 'FAILED' },
            });
            return NextResponse.json(
              { error: 'Payment gateway rejected the refund request.' },
              { status: 502 }
            );
          }
          refundId = refundResult.refundId;
        } catch (gatewayError) {
          console.error('Payment gateway refund failed:', gatewayError);
          await prisma.refund.update({
            where: { id: step1.pendingRefund.id },
            data: { status: 'FAILED' },
          });
          return NextResponse.json(
            { error: 'Payment gateway refund failed. Please try again.' },
            { status: 502 }
          );
        }
      }

      // Step 3: Finalize refund record as SUCCESS (normalized from provider 'processed') and update order paymentStatus
      await prisma.$transaction(async (tx) => {
        await tx.refund.update({
          where: { id: step1.pendingRefund.id },
          data: {
            status: refundStatus,
            providerRefundId: refundId,
          },
        });

        const successfulRefunds = await tx.refund.findMany({
          where: { orderId: id, status: 'SUCCESS' },
          select: { amount: true },
        });
        const totalSuccessRefunded = successfulRefunds.reduce((sum, r) => sum + r.amount, 0);
        const isFullRefund = totalSuccessRefunded >= step1.orderTotal;

        await tx.order.update({
          where: { id },
          data: {
            paymentStatus: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: id,
            status: step1.orderStatus,
            note: `Refund of Rs ${Math.round(step1.amountToRefund / 100)} processed (${refundId})`,
            changedBy: session.user.email || 'ADMIN',
          },
        });
      });

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'ISSUE_REFUND',
        entity: 'Order',
        entityId: id,
        details: { refundId, amount: step1.amountToRefund },
      });

      return NextResponse.json({
        success: true,
        refund: {
          refundId,
          amount: step1.amountToRefund,
          status: refundStatus,
        },
      });
    }

    // Action: Save Internal Notes
    if (action === 'save_notes') {
      if (internalNotes !== undefined && internalNotes !== null && typeof internalNotes !== 'string') {
        return NextResponse.json({ error: 'Internal notes must be a string.' }, { status: 400 });
      }
      const cleanNotes =
        typeof internalNotes === 'string' && internalNotes.trim() ? internalNotes.trim() : null;
      if (cleanNotes && cleanNotes.length > 2000) {
        return NextResponse.json(
          { error: 'Internal notes cannot exceed 2000 characters.' },
          { status: 400 }
        );
      }

      const updated = await prisma.order.update({
        where: { id },
        data: { internalNotes: cleanNotes },
      });

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'UPDATE_ORDER_NOTES',
        entity: 'Order',
        entityId: id,
        details: { orderNumber: order.orderNumber, hasNotes: Boolean(cleanNotes) },
      });

      return NextResponse.json({ success: true, order: updated });
    }

    return NextResponse.json({ error: 'Unrecognized action' }, { status: 400 });
  } catch (error) {
    if (error instanceof RefundValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (isPrismaMalformedIdError(error)) {
      return NextResponse.json({ error: 'Invalid order ID format' }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    console.error('Order admin update error:', error);
    return NextResponse.json({ error: 'Failed to update order' }, { status: 500 });
  }
}


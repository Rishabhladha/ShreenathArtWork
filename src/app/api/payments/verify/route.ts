import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getPaymentProvider } from '@/lib/payments';
import { markOrderPaid } from '@/lib/commerce/payment-completion';
import { releaseStockReservation } from '@/lib/commerce/stock-reservation';
import { PaymentStatus, OrderStatus } from '@prisma/client';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { orderId, providerOrderId, paymentId, signature } = body;

    if (!orderId || !providerOrderId || !paymentId || !signature) {
      return NextResponse.json(
        { error: 'Missing payment verification parameters (orderId, providerOrderId, paymentId, signature)' },
        { status: 400 }
      );
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        payments: true,
      },
    });

    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    if (order.paymentMethod !== 'ONLINE') {
      return NextResponse.json(
        { error: 'Only online payment orders can be verified via payment gateway' },
        { status: 400 }
      );
    }

    // Idempotency: if already paid, return success immediately
    if (order.paymentStatus === PaymentStatus.PAID) {
      return NextResponse.json({
        success: true,
        message: 'Payment already verified',
        orderNumber: order.orderNumber,
        guestAccessToken: order.guestAccessToken,
      });
    }

    // Verify HMAC signature
    const provider = getPaymentProvider();
    const verification = await provider.verifyPayment({
      orderId: providerOrderId,
      paymentId,
      signature,
    });

    if (!verification.isValid) {
      // Signature verification failed: release stock reservation safely
      await releaseStockReservation(order.id);

      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: order.id },
          data: {
            paymentStatus: PaymentStatus.FAILED,
            status: OrderStatus.CANCELLED,
          },
        });

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            status: OrderStatus.CANCELLED,
            note: `Payment verification failed: Invalid HMAC signature for ${paymentId}`,
            changedBy: 'GATEWAY_VERIFY',
          },
        });
      });

      return NextResponse.json(
        { error: 'Payment signature verification failed. Your reserved items have been restored.' },
        { status: 400 }
      );
    }

    // Authoritative payment marking
    const result = await markOrderPaid({
      orderId: order.id,
      providerPaymentId: paymentId,
      providerOrderId,
      amount: order.total,
      source: 'VERIFY_API',
    });

    return NextResponse.json({
      success: true,
      orderNumber: result.orderNumber,
      orderId: order.id,
      guestAccessToken: order.guestAccessToken,
    });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Technical error verifying payment signature' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getServerAuthSession } from '@/lib/auth';
import { getPaymentProvider } from '@/lib/payments';
import { confirmOrderPayment, failOrderPayment } from '@/lib/payments/settlement';
import { PATHS } from '@/lib/paths';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function htmlRedirectBridge(targetPath: string, title: string): NextResponse {
  const safePath = targetPath.startsWith('/') && !targetPath.startsWith('//') ? targetPath : PATHS.checkout;
  const escapedPath = escapeHtmlAttr(safePath);
  const escapedTitle = escapeHtmlAttr(title);

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="refresh" content="0;url=${escapedPath}" />
  <title>${escapedTitle}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; background: #ffffff; color: #0f172a; }
    .card { text-align: center; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; max-width: 360px; }
    a { color: #2563eb; text-decoration: underline; font-size: 14px; }
    p { font-size: 14px; color: #475569; margin: 0 0 12px; }
  </style>
</head>
<body>
  <div class="card">
    <p>${escapedTitle}</p>
    <a href="${escapedPath}">Continue</a>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function buildCheckoutErrorPath(
  message: string,
  extra?: { failedOrderId?: string; failedPaymentId?: string }
): string {
  const params = new URLSearchParams();
  params.set('payment_error', message);
  if (extra?.failedOrderId) {
    params.set('failed_order_id', extra.failedOrderId);
  }
  if (extra?.failedPaymentId) {
    params.set('failed_payment_id', extra.failedPaymentId);
  }
  return `${PATHS.checkout}?${params.toString()}`;
}

async function parseCallbackParams(req: Request): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  const url = new URL(req.url);
  url.searchParams.forEach((value, key) => {
    result[key] = value;
  });

  const contentType = (req.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    const json = await req.json().catch(() => null);
    if (json && typeof json === 'object' && !Array.isArray(json)) {
      for (const [key, val] of Object.entries(json as Record<string, unknown>)) {
        if (typeof val === 'string') {
          result[key] = val;
        } else if (val && typeof val === 'object') {
          for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
            if (typeof subVal === 'string') {
              result[`${key}[${subKey}]`] = subVal;
            }
          }
        }
      }
    }
    return result;
  }

  const rawText = await req.text().catch(() => '');
  if (rawText) {
    const searchParams = new URLSearchParams(rawText);
    searchParams.forEach((value, key) => {
      result[key] = value;
    });
  }

  return result;
}

async function findOrderForCallback(orderId?: string, providerOrderId?: string) {
  if (orderId && orderId.trim()) {
    const order = await prisma.order.findUnique({
      where: { id: orderId.trim() },
      include: {
        items: true,
        payments: true,
        couponRedemptions: true,
      },
    });
    if (order) return order;
  }

  if (providerOrderId && providerOrderId.trim()) {
    const payment = await prisma.payment.findFirst({
      where: { providerOrderId: providerOrderId.trim() },
      select: { orderId: true },
    });
    if (payment?.orderId) {
      return prisma.order.findUnique({
        where: { id: payment.orderId },
        include: {
          items: true,
          payments: true,
          couponRedemptions: true,
        },
      });
    }
  }

  return null;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const errorDesc = url.searchParams.get('error[description]') || url.searchParams.get('payment_error');
  if (errorDesc) {
    return htmlRedirectBridge(buildCheckoutErrorPath(errorDesc), 'Returning to checkout...');
  }
  return htmlRedirectBridge(PATHS.checkout, 'Returning to checkout...');
}

export async function POST(req: Request) {
  try {
    const params = await parseCallbackParams(req);
    const queryOrderId = (params.orderId || '').trim();
    const razorpayOrderId = (params.razorpay_order_id || '').trim();
    const razorpayPaymentId = (params.razorpay_payment_id || '').trim();
    const razorpaySignature = (params.razorpay_signature || '').trim();

    // 1. Success callback from Razorpay Checkout
    if (razorpayOrderId && razorpayPaymentId && razorpaySignature) {
      const order = await findOrderForCallback(queryOrderId, razorpayOrderId);
      if (!order || order.paymentMethod !== 'ONLINE') {
        return htmlRedirectBridge(
          buildCheckoutErrorPath('Matching online order was not found for this payment.'),
          'Payment verification failed'
        );
      }

      const matchedPayment = order.payments.find((p) => p.providerOrderId === razorpayOrderId);
      if (!matchedPayment) {
        return htmlRedirectBridge(
          buildCheckoutErrorPath('Payment order ID does not match this order.'),
          'Payment verification failed'
        );
      }

      if (order.paymentStatus === 'PAID' && order.status !== 'CANCELLED') {
        return htmlRedirectBridge(
          PATHS.orderConfirmed(order.orderNumber),
          'Payment confirmed. Redirecting to your order...'
        );
      }

      if (
        order.status === 'CANCELLED' ||
        order.paymentStatus === 'CANCELLED' ||
        order.paymentStatus === 'FAILED'
      ) {
        return htmlRedirectBridge(
          buildCheckoutErrorPath('This order was already cancelled or payment failed.'),
          'Order unavailable'
        );
      }

      const provider = getPaymentProvider(matchedPayment.provider);
      const verification = await provider.verifyPayment({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
      });

      if (!verification.isValid) {
        await failOrderPayment({
          order,
          providerOrderId: razorpayOrderId,
          providerPaymentId: razorpayPaymentId,
          nextPaymentStatus: 'FAILED',
          failureReason: 'HMAC signature verification failed',
          historyNote: 'Payment signature verification failed',
          changedBy: 'GATEWAY',
          activityReason: 'Signature mismatch',
        });

        return htmlRedirectBridge(
          buildCheckoutErrorPath('Invalid payment signature. Payment could not be verified.'),
          'Payment verification failed'
        );
      }

      const { confirmed } = await confirmOrderPayment({
        order,
        providerOrderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        method: verification.method,
        fee: verification.fee,
        changedBy: 'GATEWAY',
      });

      if (!confirmed) {
        const latest = await prisma.order.findUnique({
          where: { id: order.id },
          select: { status: true, paymentStatus: true, orderNumber: true },
        });
        if (latest?.paymentStatus === 'PAID' && latest.status !== 'CANCELLED') {
          return htmlRedirectBridge(
            PATHS.orderConfirmed(latest.orderNumber),
            'Payment confirmed. Redirecting to your order...'
          );
        }
        return htmlRedirectBridge(
          buildCheckoutErrorPath('Order state changed and could not be confirmed.'),
          'Payment could not be confirmed'
        );
      }

      return htmlRedirectBridge(
        PATHS.orderConfirmed(order.orderNumber),
        'Payment confirmed. Redirecting to your order...'
      );
    }

    // 2. Failure callback from Razorpay Checkout
    let metaOrderId = '';
    let metaPaymentId = '';
    if (params['error[metadata]']) {
      try {
        const meta = JSON.parse(params['error[metadata]']) as {
          order_id?: string;
          payment_id?: string;
        };
        metaOrderId = typeof meta.order_id === 'string' ? meta.order_id.trim() : '';
        metaPaymentId = typeof meta.payment_id === 'string' ? meta.payment_id.trim() : '';
      } catch {
        // Ignore malformed metadata JSON
      }
    }

    const failureReason =
      (params['error[description]'] || params['error[reason]'] || 'Payment was not completed').trim();

    const order = await findOrderForCallback(queryOrderId, metaOrderId);
    if (!order || order.paymentMethod !== 'ONLINE') {
      return htmlRedirectBridge(
        buildCheckoutErrorPath(failureReason),
        'Returning to checkout...'
      );
    }

    if (order.paymentStatus === 'PAID' && order.status !== 'CANCELLED') {
      return htmlRedirectBridge(
        PATHS.orderConfirmed(order.orderNumber),
        'Payment confirmed. Redirecting to your order...'
      );
    }

    const session = await getServerAuthSession().catch(() => null);
    const hasOwnerSession = Boolean(session?.user?.id && order.userId === session.user.id);
    const matchedPayment = metaOrderId
      ? order.payments.find((p) => p.providerOrderId === metaOrderId)
      : order.payments[0];

    let verifiedGatewayFailure = false;
    if (!hasOwnerSession && metaPaymentId && matchedPayment?.providerOrderId) {
      try {
        const provider = getPaymentProvider(matchedPayment.provider);
        const fetched = await provider.fetchPayment(metaPaymentId);
        if (
          fetched.status === 'failed' &&
          (!fetched.orderId || fetched.orderId === matchedPayment.providerOrderId)
        ) {
          verifiedGatewayFailure = true;
        }
      } catch {
        verifiedGatewayFailure = false;
      }
    }

    if (hasOwnerSession || verifiedGatewayFailure) {
      await failOrderPayment({
        order,
        providerOrderId: matchedPayment?.providerOrderId || undefined,
        providerPaymentId: metaPaymentId || null,
        nextPaymentStatus: 'FAILED',
        failureReason,
        historyNote: `Payment failed: ${failureReason}`,
        changedBy: 'GATEWAY',
        activityReason: failureReason,
      });

      return htmlRedirectBridge(
        buildCheckoutErrorPath(
          `Payment failed: ${failureReason}. Your reserved items have been restored.`
        ),
        'Payment failed. Returning to checkout...'
      );
    }

    return htmlRedirectBridge(
      buildCheckoutErrorPath(`Payment failed: ${failureReason}.`, {
        failedOrderId: order.id,
        failedPaymentId: metaPaymentId || undefined,
      }),
      'Payment failed. Returning to checkout...'
    );
  } catch (error) {
    console.error('Razorpay callback error:', error);
    return htmlRedirectBridge(
      buildCheckoutErrorPath('Unable to complete payment verification. Please try again.'),
      'Returning to checkout...'
    );
  }
}

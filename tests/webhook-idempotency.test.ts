import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  order: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  payment: {
    findFirst: vi.fn(),
    updateMany: vi.fn(),
  },
  orderStatusHistory: {
    create: vi.fn(),
  },
  productVariant: {
    update: vi.fn(),
  },
  coupon: {
    updateMany: vi.fn(),
  },
  couponRedemption: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockSendOrderConfirmationEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/email', () => ({ sendOrderConfirmationEmail: mockSendOrderConfirmationEmail }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));

// Intentionally keep @/lib/payments (SimulatedRazorpayProvider) and @/lib/payments/reservation UNMOCKED
import { getPaymentProvider, SimulatedRazorpayProvider } from '@/lib/payments';
import { releaseOrderReservation } from '@/lib/payments/reservation';
import { POST as webhookPOST } from '@/app/api/payments/webhook/route';
import { POST as verifyPaymentPOST } from '@/app/api/payments/verify/route';
import { POST as failPaymentPOST } from '@/app/api/payments/fail/route';

const TEST_SECRET = 'simulated_secret_key_nathdwara_art';

function signWebhookBody(rawBody: string, secret: string = TEST_SECRET) {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

function makeWebhookReq(rawBody: string, signature: string) {
  return new Request('http://localhost/api/payments/webhook', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-razorpay-signature': signature,
    },
    body: rawBody,
  });
}

function makeJsonReq(url: string, body: unknown) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Webhook Signature, Payment Verification & Idempotency Handling (Real Providers & Handlers)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('PAYMENT_MODE', 'simulated');
    vi.stubEnv('SIMULATED_RAZORPAY_SECRET', TEST_SECRET);
    mockGetServerAuthSession.mockResolvedValue({ user: { id: 'usr_1', email: 'patron@example.com' } });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('validates authentic webhook payload with HMAC header and updates order/payment atomically', async () => {
    const provider = getPaymentProvider();
    expect(provider).toBeInstanceOf(SimulatedRazorpayProvider);

    const rawPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: { entity: { id: 'pay_SIM_test', order_id: 'order_SIM_test', status: 'captured' } },
      },
    });
    const signature = signWebhookBody(rawPayload);
    expect(provider.verifyWebhook(rawPayload, signature)).toBe(true);

    mockPrisma.payment.findFirst.mockResolvedValueOnce({
      id: 'pay_rec_1',
      orderId: 'ord_1',
      providerOrderId: 'order_SIM_test',
      status: 'CREATED',
      order: {
        id: 'ord_1',
        status: 'PLACED',
        paymentStatus: 'CREATED',
      },
    });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_1' });

    const res = await webhookPOST(makeWebhookReq(rawPayload, signature));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ status: 'ok', received: true });
    expect(mockPrisma.order.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'ord_1',
        paymentStatus: { in: ['CREATED', 'PENDING'] },
        status: { not: 'CANCELLED' },
      },
      data: {
        paymentStatus: 'PAID',
        status: 'CONFIRMED',
      },
    });
    expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
      where: { id: 'pay_rec_1', status: { not: 'PAID' } },
      data: { status: 'PAID', providerPaymentId: 'pay_SIM_test' },
    });
    expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: 'ord_1',
        status: 'CONFIRMED',
        changedBy: 'WEBHOOK',
      }),
    });
  });

  it('rejects webhook payload with altered body or signature (400) without touching DB', async () => {
    const rawPayload = JSON.stringify({ event: 'payment.captured' });
    const tamperedSignature = 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789';

    const provider = new SimulatedRazorpayProvider();
    expect(provider.verifyWebhook(rawPayload, tamperedSignature)).toBe(false);

    const badSigRes = await webhookPOST(makeWebhookReq(rawPayload, tamperedSignature));
    expect(badSigRes.status).toBe(400);
    expect((await badSigRes.json()).error).toBe('Invalid webhook signature');

    const validSigForOriginal = signWebhookBody(rawPayload);
    const alteredBody = JSON.stringify({ event: 'payment.captured', tampered: true });
    const alteredBodyRes = await webhookPOST(makeWebhookReq(alteredBody, validSigForOriginal));
    expect(alteredBodyRes.status).toBe(400);

    expect(mockPrisma.payment.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('maintains idempotency on duplicate payment.captured webhook, concurrent claim loss, and late payment on CANCELLED order', async () => {
    const rawPayload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: { entity: { id: 'pay_SIM_dup', order_id: 'order_SIM_dup', status: 'captured' } },
      },
    });
    const signature = signWebhookBody(rawPayload);

    // 1) Duplicate webhook when order is already PAID -> 200, no $transaction
    mockPrisma.payment.findFirst.mockResolvedValueOnce({
      id: 'pay_rec_dup',
      orderId: 'ord_dup',
      providerOrderId: 'order_SIM_dup',
      status: 'PAID',
      order: { id: 'ord_dup', status: 'CONFIRMED', paymentStatus: 'PAID' },
    });
    const dupRes = await webhookPOST(makeWebhookReq(rawPayload, signature));
    expect(dupRes.status).toBe(200);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockPrisma.order.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.payment.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.orderStatusHistory.create).not.toHaveBeenCalled();

    // 2) Concurrent claim loss inside $transaction (order.updateMany count: 0) -> 200, skips payment/history writes
    mockPrisma.payment.findFirst.mockResolvedValueOnce({
      id: 'pay_rec_race',
      orderId: 'ord_race',
      providerOrderId: 'order_SIM_dup',
      status: 'CREATED',
      order: { id: 'ord_race', status: 'PLACED', paymentStatus: 'CREATED' },
    });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });
    const raceRes = await webhookPOST(makeWebhookReq(rawPayload, signature));
    expect(raceRes.status).toBe(200);
    expect(mockPrisma.payment.updateMany).not.toHaveBeenCalled();
    expect(mockPrisma.orderStatusHistory.create).not.toHaveBeenCalled();

    // 3) Late payment received on already-CANCELLED order -> logs warning without confirming order
    mockPrisma.payment.findFirst.mockResolvedValueOnce({
      id: 'pay_rec_canc',
      orderId: 'ord_canc',
      providerOrderId: 'order_SIM_dup',
      status: 'FAILED',
      order: { id: 'ord_canc', status: 'CANCELLED', paymentStatus: 'CANCELLED' },
    });
    mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_late' });

    const lateRes = await webhookPOST(makeWebhookReq(rawPayload, signature));
    const lateJson = await lateRes.json();
    expect(lateRes.status).toBe(200);
    expect(lateJson).toEqual({
      status: 'ok',
      warning: 'Payment captured for cancelled order',
    });
    expect(mockPrisma.order.updateMany).toHaveBeenCalledTimes(1); // Only from case 2 above
    expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: 'ord_canc',
        status: 'CANCELLED',
        note: expect.stringContaining('Late payment received (pay_SIM_dup)'),
        changedBy: 'WEBHOOK',
      }),
    });
  });

  it('handles verify idempotency, CANCELLED/providerOrderId guards, and verify vs fail race without double stock release', async () => {
    const provider = new SimulatedRazorpayProvider();
    const validSig = provider.generateSimulatedSignature('order_SIM_1', 'pay_SIM_1');

    const baseOrder = {
      id: 'ord_v1',
      orderNumber: 'ORD-2026-V1',
      userId: 'usr_1',
      customerName: 'Patron',
      customerEmail: 'patron@example.com',
      shippingAddress: JSON.stringify({
        addressLine1: 'Temple Gate',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
      }),
      total: 100000,
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      status: 'CONFIRMED',
      items: [{ variantId: 'var_1', quantity: 1, titleSnapshot: 'Pichwai', sizeSnapshot: '12x16', frameSnapshot: 'Teak', priceSnapshot: 100000 }],
      payments: [{ id: 'pay_1', providerOrderId: 'order_SIM_1' }],
      couponRedemptions: [],
    };

    // 1) verify idempotency when already PAID -> 200 without re-sending email
    mockPrisma.order.findUnique.mockResolvedValueOnce(baseOrder);
    const idempRes = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_v1',
        providerOrderId: 'order_SIM_1',
        paymentId: 'pay_SIM_1',
        signature: validSig,
      })
    );
    expect(idempRes.status).toBe(200);
    expect((await idempRes.json()).message).toBe('Payment already verified');
    expect(mockSendOrderConfirmationEmail).not.toHaveBeenCalled();

    // 2) verify on CANCELLED order -> 400
    mockPrisma.order.findUnique.mockResolvedValueOnce({
      ...baseOrder,
      status: 'CANCELLED',
      paymentStatus: 'CANCELLED',
    });
    const cancelledRes = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_v1',
        providerOrderId: 'order_SIM_1',
        paymentId: 'pay_SIM_1',
        signature: validSig,
      })
    );
    expect(cancelledRes.status).toBe(400);

    // 3) verify with mismatched providerOrderId -> 400
    mockPrisma.order.findUnique.mockResolvedValueOnce({
      ...baseOrder,
      status: 'PLACED',
      paymentStatus: 'CREATED',
    });
    const mismatchRes = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_v1',
        providerOrderId: 'order_SIM_OTHER',
        paymentId: 'pay_SIM_1',
        signature: validSig,
      })
    );
    expect(mismatchRes.status).toBe(400);

    // 4) verify vs fail race:
    //    - verify loses CREATED -> PAID claim to concurrent cancel -> 409
    mockPrisma.order.findUnique
      .mockResolvedValueOnce({ ...baseOrder, status: 'PLACED', paymentStatus: 'CREATED' })
      .mockResolvedValueOnce({ status: 'CANCELLED', paymentStatus: 'CANCELLED', orderNumber: 'ORD-2026-V1' });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });
    const verifyRaceLost = await verifyPaymentPOST(
      makeJsonReq('http://localhost/api/payments/verify', {
        orderId: 'ord_v1',
        providerOrderId: 'order_SIM_1',
        paymentId: 'pay_SIM_1',
        signature: validSig,
      })
    );
    expect(verifyRaceLost.status).toBe(409);

    //    - fail loses CREATED -> CANCELLED claim because order is already PAID -> 409 without releaseOrderReservation
    mockPrisma.order.findUnique
      .mockResolvedValueOnce({ ...baseOrder, status: 'PLACED', paymentStatus: 'CREATED' })
      .mockResolvedValueOnce({ paymentStatus: 'PAID' });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });
    const failRaceLost = await failPaymentPOST(
      makeJsonReq('http://localhost/api/payments/fail', {
        orderId: 'ord_v1',
        reason: 'cancelled',
      })
    );
    expect(failRaceLost.status).toBe(409);
    expect(mockPrisma.productVariant.update).not.toHaveBeenCalled();
    expect(typeof releaseOrderReservation).toBe('function');
  });
});

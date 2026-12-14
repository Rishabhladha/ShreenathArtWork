import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  siteSettings: {
    findFirst: vi.fn(),
  },
  productVariant: {
    findMany: vi.fn(),
    updateMany: vi.fn(),
    update: vi.fn(),
  },
  coupon: {
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  couponRedemption: {
    findMany: vi.fn(),
    deleteMany: vi.fn(),
  },
  order: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  orderItem: {
    deleteMany: vi.fn(),
  },
  payment: {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  orderStatusHistory: {
    create: vi.fn(),
  },
  address: {
    findFirst: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
  },
  cartItem: {
    deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
  },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSendOrderConfirmationEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@/lib/email', () => ({ sendOrderConfirmationEmail: mockSendOrderConfirmationEmail }));

import {
  getPaymentProvider,
  getPublicPaymentGatewayMode,
  isRazorpayTestKey,
  RealRazorpayProvider,
  resolvePaymentMode,
  SimulatedRazorpayProvider,
} from '@/lib/payments';
import { generateOrderNumber, isOrderNumberUniqueError } from '@/lib/payments/order-number';
import { POST as createOrderPOST } from '@/app/api/payments/create-order/route';
import { POST as verifyPaymentPOST } from '@/app/api/payments/verify/route';
import { POST as webhookPOST } from '@/app/api/payments/webhook/route';
import { POST as simulateSignaturePOST } from '@/app/api/payments/simulate-signature/route';
import { POST as callbackPOST } from '@/app/api/payments/callback/route';
import { GET as settingsGET } from '@/app/api/settings/route';

function makeJsonReq(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('Razorpay Test Gateway Integration', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 9, resetAt: Date.now() + 60_000 });
    mockGetServerAuthSession.mockResolvedValue({ user: { id: 'usr_1', email: 'patron@example.com' } });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
    mockPrisma.order.findMany.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis.fetch = originalFetch;
  });

  describe('Order Number Generation & Uniqueness', () => {
    it('generates dynamic date-stamped, unambiguous, unique order numbers within Razorpay receipt limit', () => {
      const jan2027 = generateOrderNumber(new Date('2027-01-05T10:00:00Z'));
      expect(jan2027).toMatch(/^ORD-20270105-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
      expect(jan2027.length).toBe(21);
      expect(jan2027.length).toBeLessThanOrEqual(40);

      const seen = new Set<string>();
      for (let i = 0; i < 5000; i++) {
        const id = generateOrderNumber();
        expect(id).toMatch(/^ORD-\d{8}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{8}$/);
        seen.add(id);
      }
      expect(seen.size).toBe(5000);

      expect(isOrderNumberUniqueError({ code: 'P2002', meta: { target: 'Order_orderNumber_key' } })).toBe(true);
      expect(isOrderNumberUniqueError({ code: 'P2002', meta: { target: ['orderNumber'] } })).toBe(true);
      expect(isOrderNumberUniqueError({ code: 'P2025' })).toBe(false);
    });
  });

  describe('Payment Mode & Credential Resolution', () => {
    it('resolves simulated by default, razorpay when explicitly set or when keys are present with PAYMENT_MODE unset', () => {
      vi.stubEnv('PAYMENT_MODE', '');
      vi.stubEnv('RAZORPAY_KEY_ID', '');
      vi.stubEnv('RAZORPAY_KEY_SECRET', '');
      expect(resolvePaymentMode()).toBe('simulated');
      expect(getPublicPaymentGatewayMode()).toBe('simulated');
      expect(getPaymentProvider()).toBeInstanceOf(SimulatedRazorpayProvider);

      // Keys present without PAYMENT_MODE -> automatically selects razorpay
      vi.stubEnv('RAZORPAY_KEY_ID', ' rzp_test_abc123 ');
      vi.stubEnv('RAZORPAY_KEY_SECRET', ' sec_test_xyz ');
      expect(resolvePaymentMode()).toBe('razorpay');
      expect(getPublicPaymentGatewayMode()).toBe('razorpay_test');
      expect(getPaymentProvider()).toBeInstanceOf(RealRazorpayProvider);

      // Explicit simulated still overrides even if Razorpay keys exist
      vi.stubEnv('PAYMENT_MODE', 'simulated');
      expect(resolvePaymentMode()).toBe('simulated');
      expect(getPublicPaymentGatewayMode()).toBe('simulated');

      // Explicit razorpay with live key
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_live_123');
      expect(getPublicPaymentGatewayMode()).toBe('razorpay_live');
      expect(isRazorpayTestKey('rzp_test_123')).toBe(true);
      expect(isRazorpayTestKey('rzp_live_123')).toBe(false);
    });
  });

  describe('RealRazorpayProvider', () => {
    it('creates Razorpay order with trimmed Basic auth, receipt truncation, and payment_capture: 1', async () => {
      vi.stubEnv('RAZORPAY_KEY_ID', ' rzp_test_key123 ');
      vi.stubEnv('RAZORPAY_KEY_SECRET', ' secret_456 ');

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'order_RzpTest001',
            amount: 250000,
            currency: 'INR',
            receipt: 'ORD-2026-1234ABCD',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const provider = new RealRazorpayProvider();
      const result = await provider.createOrder(250000, 'INR', 'ORD-2026-1234ABCD');

      expect(result).toEqual({
        providerOrderId: 'order_RzpTest001',
        amount: 250000,
        currency: 'INR',
        receipt: 'ORD-2026-1234ABCD',
      });

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.razorpay.com/v1/orders');
      const expectedAuth = `Basic ${Buffer.from('rzp_test_key123:secret_456').toString('base64')}`;
      expect(init.headers.Authorization).toBe(expectedAuth);
      expect(JSON.parse(init.body)).toMatchObject({
        amount: 250000,
        currency: 'INR',
        receipt: 'ORD-2026-1234ABCD',
        payment_capture: 1,
      });
    });

    it('rejects amounts below 100 paise before calling Razorpay API', async () => {
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key123');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'secret_456');

      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const provider = new RealRazorpayProvider();
      await expect(provider.createOrder(50, 'INR', 'ORD-1')).rejects.toThrow(
        /at least 100 paise/i
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('verifies valid Razorpay HMAC signature and enriches method and fee via Payments API', async () => {
      const secret = 'rzp_test_secret_789';
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key_789');
      vi.stubEnv('RAZORPAY_KEY_SECRET', secret);

      const orderId = 'order_RzpTest002';
      const paymentId = 'pay_RzpTest002';
      const signature = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const fetchMock = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: paymentId,
            order_id: orderId,
            status: 'captured',
            amount: 150000,
            method: 'upi',
            fee: 3540,
            created_at: 1700000000,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const provider = new RealRazorpayProvider();
      const verified = await provider.verifyPayment({ orderId, paymentId, signature });

      expect(verified).toEqual({
        isValid: true,
        paymentId,
        orderId,
        method: 'UPI',
        fee: 3540,
      });
    });

    it('rejects valid signature when fetched Razorpay payment status is failed, and falls back gracefully on lookup outage', async () => {
      const secret = 'rzp_test_secret_789';
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key_789');
      vi.stubEnv('RAZORPAY_KEY_SECRET', secret);

      const orderId = 'order_RzpTest003';
      const paymentId = 'pay_RzpTest003';
      const signature = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const provider = new RealRazorpayProvider();

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: paymentId,
            order_id: orderId,
            status: 'failed',
            amount: 150000,
            method: 'card',
            created_at: 1700000000,
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const failedLookupRes = await provider.verifyPayment({ orderId, paymentId, signature });
      expect(failedLookupRes.isValid).toBe(false);

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      globalThis.fetch = vi.fn().mockRejectedValueOnce(new Error('Network timeout')) as unknown as typeof fetch;

      const resilientRes = await provider.verifyPayment({ orderId, paymentId, signature });
      expect(resilientRes).toEqual({
        isValid: true,
        paymentId,
        orderId,
        method: 'ONLINE',
        fee: 0,
      });
      warnSpy.mockRestore();
    });

    it('verifies webhook with RAZORPAY_WEBHOOK_SECRET and throws fail-closed when RAZORPAY_WEBHOOK_SECRET is missing', () => {
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'key_secret_fallback');
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'whsec_test_123');

      const rawBody = JSON.stringify({ event: 'payment.captured' });
      const whSig = crypto.createHmac('sha256', 'whsec_test_123').update(rawBody).digest('hex');
      const keySig = crypto.createHmac('sha256', 'key_secret_fallback').update(rawBody).digest('hex');

      const provider = new RealRazorpayProvider();
      expect(provider.verifyWebhook(rawBody, whSig)).toBe(true);
      expect(provider.verifyWebhook(rawBody, keySig)).toBe(false);

      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');
      expect(() => provider.verifyWebhook(rawBody, keySig)).toThrow(
        /RAZORPAY_WEBHOOK_SECRET is not configured/
      );
    });
  });

  describe('API Routes in Razorpay Test Mode', () => {
    const validCheckoutPayload = {
      items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 1 }],
      address: {
        customerName: 'Asha Collector',
        customerEmail: 'asha@example.com',
        customerPhone: '9876543210',
        addressLine1: '12 Shreenathji Marg',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
        paymentMethod: 'ONLINE',
      },
    };

    it('returns 503 before stock reservation if PAYMENT_MODE=razorpay and keys are missing', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', '');
      vi.stubEnv('RAZORPAY_KEY_SECRET', '');

      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '18x24',
          frame: 'Teak',
          price: 150000,
          stock: 3,
          product: { id: 'prod_1', title: 'Kamal Talai', status: 'ACTIVE' },
        },
      ]);

      const res = await createOrderPOST(makeJsonReq('http://localhost/api/payments/create-order', validCheckoutPayload));
      expect(res.status).toBe(503);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates Razorpay test order and returns keyId, isSimulated=false, and isTestMode=true', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_1234567890');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'test_secret_abcdef');

      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        standardShippingCharge: 19900,
        gstEnabled: true,
        gstRatePercent: 12,
        codEnabled: true,
      });
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '18x24',
          frame: 'Teak',
          price: 150000,
          stock: 3,
          product: { id: 'prod_1', title: 'Kamal Talai', status: 'ACTIVE' },
        },
      ]);
      mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.order.create.mockResolvedValueOnce({
        id: 'ord_rzp_1',
        orderNumber: 'ORD-2026-RZP1',
        customerName: 'Asha Collector',
        customerEmail: 'asha@example.com',
        total: 169900,
        items: [{ variantId: 'var_1', quantity: 1 }],
        couponRedemptions: [],
      });
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
      mockPrisma.payment.create.mockResolvedValueOnce({ id: 'pay_rec_1' });

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'order_RzpCreated1',
            amount: 169900,
            currency: 'INR',
            receipt: 'ORD-2026-RZP1',
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const res = await createOrderPOST(makeJsonReq('http://localhost/api/payments/create-order', validCheckoutPayload));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toMatchObject({
        success: true,
        orderId: 'ord_rzp_1',
        orderNumber: 'ORD-2026-RZP1',
        providerOrderId: 'order_RzpCreated1',
        amount: 169900,
        currency: 'INR',
        paymentMethod: 'ONLINE',
        isSimulated: false,
        isTestMode: true,
        keyId: 'rzp_test_1234567890',
      });
      expect(mockPrisma.payment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          provider: 'razorpay',
          providerOrderId: 'order_RzpCreated1',
          amount: 169900,
        }),
      });
    });

    it('blocks simulate-signature endpoint when PAYMENT_MODE=razorpay', async () => {
      vi.stubEnv('NODE_ENV', 'development');
      vi.stubEnv('PAYMENT_MODE', 'razorpay');

      const res = await simulateSignaturePOST(
        makeJsonReq('http://localhost/api/payments/simulate-signature', {
          orderId: 'order_RzpCreated1',
          paymentId: 'pay_test',
        })
      );
      expect(res.status).toBe(403);
    });

    it('verifies Razorpay payment via /api/payments/verify and persists enriched method and fee', async () => {
      const secret = 'test_secret_verify';
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_verify');
      vi.stubEnv('RAZORPAY_KEY_SECRET', secret);

      const providerOrderId = 'order_RzpVerify1';
      const paymentId = 'pay_RzpVerify1';
      const signature = crypto
        .createHmac('sha256', secret)
        .update(`${providerOrderId}|${paymentId}`)
        .digest('hex');

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_v_rzp',
        orderNumber: 'ORD-2026-VER1',
        userId: 'usr_1',
        customerName: 'Asha',
        customerEmail: 'asha@example.com',
        shippingAddress: JSON.stringify({
          addressLine1: 'Temple Road',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
        }),
        total: 169900,
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        items: [
          {
            variantId: 'var_1',
            quantity: 1,
            titleSnapshot: 'Kamal Talai',
            sizeSnapshot: '18x24',
            frameSnapshot: 'Teak',
            priceSnapshot: 150000,
          },
        ],
        payments: [{ id: 'pay_1', provider: 'razorpay', providerOrderId }],
        couponRedemptions: [],
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_1' });

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: paymentId,
            order_id: providerOrderId,
            status: 'captured',
            amount: 169900,
            method: 'card',
            fee: 4010,
            created_at: 1700000000,
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const res = await verifyPaymentPOST(
        makeJsonReq('http://localhost/api/payments/verify', {
          orderId: 'ord_v_rzp',
          providerOrderId,
          paymentId,
          signature,
        })
      );
      expect(res.status).toBe(200);
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { orderId: 'ord_v_rzp', providerOrderId },
        data: {
          status: 'PAID',
          providerPaymentId: paymentId,
          method: 'CARD',
          fee: 4010,
        },
      });
    });

    it('processes Razorpay order.paid webhook and stores payment method and fee', async () => {
      const secret = 'whsec_order_paid';
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_wh');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'key_sec');
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', secret);

      const rawBody = JSON.stringify({
        event: 'order.paid',
        payload: {
          payment: {
            entity: {
              id: 'pay_RzpWh1',
              order_id: 'order_RzpWh1',
              status: 'captured',
              method: 'upi',
              fee: 3200,
            },
          },
          order: {
            entity: { id: 'order_RzpWh1' },
          },
        },
      });
      const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_rec_wh',
        orderId: 'ord_wh_1',
        providerOrderId: 'order_RzpWh1',
        status: 'CREATED',
        order: { id: 'ord_wh_1', status: 'PLACED', paymentStatus: 'CREATED' },
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_wh' });

      const res = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', rawBody, {
          'x-razorpay-signature': sig,
        })
      );

      expect(res.status).toBe(200);
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay_rec_wh', status: { not: 'PAID' } },
        data: {
          status: 'PAID',
          providerPaymentId: 'pay_RzpWh1',
          method: 'UPI',
          fee: 3200,
        },
      });
    });

    it('exposes public paymentGatewayMode via GET /api/settings without leaking keys', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_public_flag');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'super_secret_should_not_leak');
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);

      const res = await settingsGET();
      const json = await res.json();
      expect(res.status).toBe(200);
      expect(json.paymentGatewayMode).toBe('razorpay_test');
      expect(JSON.stringify(json)).not.toContain('rzp_test_public_flag');
      expect(JSON.stringify(json)).not.toContain('super_secret_should_not_leak');
    });

    it('confirms order and bridges to order-confirmed on valid Razorpay redirect callback POST', async () => {
      const secret = 'test_secret_cb';
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_cb');
      vi.stubEnv('RAZORPAY_KEY_SECRET', secret);

      const providerOrderId = 'order_RzpCb1';
      const paymentId = 'pay_RzpCb1';
      const signature = crypto
        .createHmac('sha256', secret)
        .update(`${providerOrderId}|${paymentId}`)
        .digest('hex');

      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_cb_1',
        orderNumber: 'ORD-2026-CB1',
        userId: 'usr_1',
        customerName: 'Asha',
        customerEmail: 'asha@example.com',
        shippingAddress: JSON.stringify({
          addressLine1: 'Temple Road',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
        }),
        total: 169900,
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        items: [
          {
            variantId: 'var_1',
            quantity: 1,
            titleSnapshot: 'Kamal Talai',
            sizeSnapshot: '18x24',
            frameSnapshot: 'Teak',
            priceSnapshot: 150000,
          },
        ],
        payments: [{ id: 'pay_cb_1', provider: 'razorpay', providerOrderId }],
        couponRedemptions: [],
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_cb_1' });

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: paymentId,
            order_id: providerOrderId,
            status: 'captured',
            amount: 169900,
            method: 'netbanking',
            fee: 3800,
            created_at: 1700000000,
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const formBody = new URLSearchParams({
        razorpay_order_id: providerOrderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: signature,
      }).toString();

      const res = await callbackPOST(
        new Request('http://localhost:3001/api/payments/callback?orderId=ord_cb_1', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody,
        })
      );
      const html = await res.text();

      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/html');
      expect(html).toContain('/checkout/order-confirmed?orderNumber=ORD-2026-CB1');
      expect(mockPrisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { userId: 'usr_1' } });
      expect(mockSendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
    });

    it('handles Razorpay redirect failure callback securely without unauthenticated cancellation', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_cb_fail');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'test_secret_cb_fail');

      mockGetServerAuthSession.mockResolvedValueOnce(null);
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_cb_fail',
        orderNumber: 'ORD-2026-CBF',
        userId: 'usr_1',
        customerName: 'Asha',
        customerEmail: 'asha@example.com',
        shippingAddress: '{}',
        total: 169900,
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        items: [{ variantId: 'var_1', quantity: 1, titleSnapshot: 'Art', sizeSnapshot: '12x16', frameSnapshot: 'Teak', priceSnapshot: 169900 }],
        payments: [{ id: 'pay_cbf', provider: 'razorpay', providerOrderId: 'order_RzpCbFail' }],
        couponRedemptions: [],
      });

      // Unauthenticated without payment_id -> does NOT mutate DB directly; passes failed_order_id back to authenticated /checkout
      const formBody = new URLSearchParams({
        'error[description]': 'Bank declined transaction',
        'error[metadata]': JSON.stringify({ order_id: 'order_RzpCbFail' }),
      }).toString();

      const res = await callbackPOST(
        new Request('http://localhost:3001/api/payments/callback?orderId=ord_cb_fail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: formBody,
        })
      );
      const html = await res.text();

      expect(res.status).toBe(200);
      expect(mockPrisma.order.updateMany).not.toHaveBeenCalled();
      expect(html).toContain('/checkout?payment_error=');
      expect(html).toContain('failed_order_id=ord_cb_fail');
    });

    it('reuses pending CREATED order ID and Razorpay order ID on identical retry even when held stock is 0', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_reuse');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'test_secret_reuse');

      const pendingOrder1 = {
        id: 'ord_pending_1',
        orderNumber: 'ORD-20261213-SAME1234',
        total: 169900,
        items: [{ variantId: 'var_1', quantity: 1 }],
        payments: [{ id: 'pay_old_1', provider: 'razorpay', providerOrderId: 'order_RzpSame1', amount: 169900 }],
        couponRedemptions: [],
      };
      mockPrisma.order.findFirst.mockResolvedValueOnce(pendingOrder1);
      mockPrisma.order.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([pendingOrder1]);
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        standardShippingCharge: 19900,
        gstEnabled: true,
        gstRatePercent: 12,
        codEnabled: true,
      });
      // Remaining DB stock is 0 because ord_pending_1 holds that 1 unit
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '18x24',
          frame: 'Teak',
          price: 150000,
          stock: 0,
          product: { id: 'prod_1', title: 'Kamal Talai', status: 'ACTIVE' },
        },
      ]);
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });

      const fetchMock = vi.fn();
      globalThis.fetch = fetchMock as unknown as typeof fetch;

      const res = await createOrderPOST(makeJsonReq('http://localhost/api/payments/create-order', validCheckoutPayload));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toMatchObject({
        success: true,
        orderId: 'ord_pending_1',
        orderNumber: 'ORD-20261213-SAME1234',
        providerOrderId: 'order_RzpSame1',
        amount: 169900,
        isTestMode: true,
      });
      expect(mockPrisma.order.create).not.toHaveBeenCalled();
      expect(mockPrisma.productVariant.updateMany).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('keeps the same Order ID when cart changes on a pending CREATED order and cleans up stale extras', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_update');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'test_secret_update');

      const pendingOrder2 = {
        id: 'ord_pending_2',
        orderNumber: 'ORD-20261213-SAME2234',
        total: 169900,
        items: [{ variantId: 'var_1', quantity: 1 }],
        payments: [{ id: 'pay_old_2', provider: 'razorpay', providerOrderId: 'order_RzpOld2', amount: 169900 }],
        couponRedemptions: [],
      };
      const staleExtraOrder = {
        id: 'ord_stale_extra',
        orderNumber: 'ORD-20261213-STALE999',
        total: 169900,
        items: [{ variantId: 'var_1', quantity: 1 }],
        payments: [{ id: 'pay_stale', provider: 'razorpay', providerOrderId: 'order_RzpStale', amount: 169900 }],
        couponRedemptions: [],
      };
      mockPrisma.order.findFirst.mockResolvedValueOnce(pendingOrder2);
      mockPrisma.order.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([pendingOrder2, staleExtraOrder]);
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        standardShippingCharge: 19900,
        gstEnabled: true,
        gstRatePercent: 12,
        codEnabled: true,
      });
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '18x24',
          frame: 'Teak',
          price: 150000,
          stock: 4,
          product: { id: 'prod_1', title: 'Kamal Talai', status: 'ACTIVE' },
        },
      ]);
      // 1) claim stale extra, 2) release extra payment, 3) claim primary pending order, 4) cancel primary payment, 5) decrement variant stock
      mockPrisma.order.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 1 });
      mockPrisma.productVariant.update.mockResolvedValue({});
      mockPrisma.orderItem.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValue({});
      mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.order.update.mockResolvedValueOnce({
        id: 'ord_pending_2',
        orderNumber: 'ORD-20261213-SAME2234',
        customerName: 'Asha Collector',
        customerEmail: 'asha@example.com',
        total: 319900,
        items: [{ variantId: 'var_1', quantity: 2 }],
        couponRedemptions: [],
      });
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
      mockPrisma.payment.create.mockResolvedValueOnce({ id: 'pay_new_2' });

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'order_RzpUpdated2',
            amount: 319900,
            currency: 'INR',
            receipt: 'ORD-20261213-SAME2234',
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const updatedPayload = {
        ...validCheckoutPayload,
        items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 2 }],
      };

      const res = await createOrderPOST(makeJsonReq('http://localhost/api/payments/create-order', updatedPayload));
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toMatchObject({
        orderId: 'ord_pending_2',
        orderNumber: 'ORD-20261213-SAME2234',
        providerOrderId: 'order_RzpUpdated2',
        amount: 319900,
      });
      expect(mockPrisma.order.create).not.toHaveBeenCalled();
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { orderId: 'ord_pending_2', status: 'CREATED' },
        data: { status: 'CANCELLED', failureReason: 'Replaced by updated checkout details' },
      });
    });

    it('retries order creation on P2002 orderNumber collision and ignores COD/mismatched webhooks', async () => {
      vi.stubEnv('PAYMENT_MODE', 'razorpay');
      vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_retry');
      vi.stubEnv('RAZORPAY_KEY_SECRET', 'test_secret_retry');
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'whsec_guard');

      // 1) P2002 collision retry
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        standardShippingCharge: 19900,
        gstEnabled: true,
        gstRatePercent: 12,
        codEnabled: true,
      });
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '18x24',
          frame: 'Teak',
          price: 150000,
          stock: 3,
          product: { id: 'prod_1', title: 'Kamal Talai', status: 'ACTIVE' },
        },
      ]);
      mockPrisma.productVariant.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.order.create
        .mockRejectedValueOnce({ code: 'P2002', meta: { target: 'Order_orderNumber_key' } })
        .mockResolvedValueOnce({
          id: 'ord_retry_ok',
          orderNumber: 'ORD-20261213-RETRY123',
          customerName: 'Asha Collector',
          customerEmail: 'asha@example.com',
          total: 169900,
          items: [{ variantId: 'var_1', quantity: 1 }],
          couponRedemptions: [],
        });
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
      mockPrisma.payment.create.mockResolvedValueOnce({ id: 'pay_retry' });

      globalThis.fetch = vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: 'order_RzpRetry1',
            amount: 169900,
            currency: 'INR',
            receipt: 'ORD-20261213-RETRY123',
          }),
          { status: 200 }
        )
      ) as unknown as typeof fetch;

      const retryRes = await createOrderPOST(
        makeJsonReq('http://localhost/api/payments/create-order', validCheckoutPayload)
      );
      expect(retryRes.status).toBe(200);
      expect(mockPrisma.order.create).toHaveBeenCalledTimes(2);

      // 2) Webhook ignores COD orders and amount-mismatched superseded payment intents
      const rawBody = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_guard',
              order_id: 'order_wh_guard',
              amount: 169900,
              status: 'captured',
            },
          },
        },
      });
      const sig = crypto.createHmac('sha256', 'whsec_guard').update(rawBody).digest('hex');

      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_cod_switch',
        orderId: 'ord_cod_switch',
        providerOrderId: 'order_wh_guard',
        status: 'CANCELLED',
        order: { id: 'ord_cod_switch', status: 'PLACED', paymentMethod: 'COD', paymentStatus: 'PENDING', total: 169900 },
      });
      const codRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', rawBody, { 'x-razorpay-signature': sig })
      );
      expect(codRes.status).toBe(200);
      expect((await codRes.json()).warning).toContain('COD');
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(2); // Only the 2 create attempts above, not webhook

      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_mismatch',
        orderId: 'ord_mismatch',
        providerOrderId: 'order_wh_guard',
        status: 'CREATED',
        order: { id: 'ord_mismatch', status: 'PLACED', paymentMethod: 'ONLINE', paymentStatus: 'CREATED', total: 319900 },
      });

      const mismatchRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', rawBody, { 'x-razorpay-signature': sig })
      );
      expect(mismatchRes.status).toBe(400);
      expect((await mismatchRes.json()).error).toContain('mismatch');
      expect(mockPrisma.order.updateMany).not.toHaveBeenCalled();
    });
  });
});

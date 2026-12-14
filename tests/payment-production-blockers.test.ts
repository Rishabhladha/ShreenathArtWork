import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';
import type { PrismaClient } from '@prisma/client';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  siteSettings: { findFirst: vi.fn() },
  productVariant: { findMany: vi.fn(), updateMany: vi.fn(), update: vi.fn() },
  coupon: { findUnique: vi.fn(), updateMany: vi.fn() },
  couponRedemption: { findMany: vi.fn(), deleteMany: vi.fn() },
  order: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  payment: {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  orderStatusHistory: { create: vi.fn() },
  address: { findFirst: vi.fn(), count: vi.fn(), create: vi.fn() },
  cartItem: { deleteMany: vi.fn() },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockSendOrderConfirmationEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/email', () => ({ sendOrderConfirmationEmail: mockSendOrderConfirmationEmail }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));

// Keep @/lib/payments, @/lib/payments/reservation, and @/lib/payments/order-confirmation UNMOCKED
import {
  getPaymentMode,
  getPaymentProvider,
  RealRazorpayProvider,
  SimulatedRazorpayProvider,
} from '@/lib/payments';
import { releaseExpiredOrderReservations } from '@/lib/payments/reservation';
import { POST as createOrderPOST } from '@/app/api/payments/create-order/route';
import { POST as webhookPOST } from '@/app/api/payments/webhook/route';
import { POST as verifyPOST } from '@/app/api/payments/verify/route';

const TEST_SIM_SECRET = 'test_simulated_secret_key_for_unit_tests';
const TEST_RZP_KEY_ID = 'rzp_test_123456';
const TEST_RZP_KEY_SECRET = 'rzp_test_key_secret_abc';
const TEST_RZP_WEBHOOK_SECRET = 'rzp_test_webhook_secret_xyz';

function signBody(rawBody: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
}

function makeJsonReq(url: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

const baseAddress = {
  customerName: 'Asha Devi',
  customerEmail: 'asha@example.com',
  customerPhone: '9876543210',
  addressLine1: '12 Temple Gate Road',
  city: 'Nathdwara',
  state: 'Rajasthan',
  postalCode: '313301',
  paymentMethod: 'ONLINE' as const,
};

describe('Payment Production Blockers (Fixes 1-4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('PAYMENT_MODE', 'simulated');
    vi.stubEnv('SIMULATED_RAZORPAY_SECRET', TEST_SIM_SECRET);
    vi.stubEnv('RAZORPAY_KEY_ID', '');
    vi.stubEnv('RAZORPAY_KEY_SECRET', '');
    vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');
    mockCheckRateLimit.mockResolvedValue({
      success: true,
      remaining: 9,
      resetAt: Date.now() + 60_000,
    });
    mockGetServerAuthSession.mockResolvedValue({
      user: { id: 'usr_1', email: 'asha@example.com' },
    });
    mockPrisma.siteSettings.findFirst.mockResolvedValue({
      freeShippingThreshold: 0,
      standardShippingCharge: 19900,
      gstEnabled: true,
      gstRatePercent: 12,
      codEnabled: true,
    });
    mockPrisma.order.findMany.mockResolvedValue([]);
    mockPrisma.cartItem.deleteMany.mockResolvedValue({ count: 1 });
    mockPrisma.$transaction.mockImplementation(
      async (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma)
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('1. getPaymentMode() & getPaymentProvider() fail-fast behavior', () => {
    it('throws in production when PAYMENT_MODE is missing without Razorpay keys or simulated without ALLOW_SIMULATED_PAYMENTS=true', () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PAYMENT_MODE', '');
      vi.stubEnv('RAZORPAY_KEY_ID', '');
      vi.stubEnv('RAZORPAY_KEY_SECRET', '');
      expect(() => getPaymentMode()).toThrow(/PAYMENT_MODE must be set to "razorpay"/);
      expect(() => getPaymentProvider()).toThrow(/PAYMENT_MODE must be set to "razorpay"/);

      vi.stubEnv('PAYMENT_MODE', 'simulated');
      vi.stubEnv('ALLOW_SIMULATED_PAYMENTS', '');
      expect(() => getPaymentMode()).toThrow(/PAYMENT_MODE must be set to "razorpay"/);
      expect(() => getPaymentProvider()).toThrow(/PAYMENT_MODE must be set to "razorpay"/);
    });

    it('throws in production when PAYMENT_MODE=razorpay is missing API keys, and works without RAZORPAY_WEBHOOK_SECRET', () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PAYMENT_MODE', 'razorpay');

      vi.stubEnv('RAZORPAY_KEY_ID', '');
      vi.stubEnv('RAZORPAY_KEY_SECRET', TEST_RZP_KEY_SECRET);
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');
      expect(() => getPaymentMode()).toThrow(/RAZORPAY_KEY_ID/);

      vi.stubEnv('RAZORPAY_KEY_ID', TEST_RZP_KEY_ID);
      vi.stubEnv('RAZORPAY_KEY_SECRET', '');
      expect(() => getPaymentMode()).toThrow(/RAZORPAY_KEY_SECRET/);

      vi.stubEnv('RAZORPAY_KEY_SECRET', TEST_RZP_KEY_SECRET);
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');
      expect(getPaymentMode()).toBe('razorpay');
      expect(getPaymentProvider()).toBeInstanceOf(RealRazorpayProvider);

      vi.stubEnv('PAYMENT_MODE', '');
      expect(getPaymentMode()).toBe('razorpay');
      expect(getPaymentProvider()).toBeInstanceOf(RealRazorpayProvider);

      // Even if PAYMENT_MODE is left at "simulated" (with ALLOW_SIMULATED_PAYMENTS off)
      // or keys have surrounding quotes, configured Razorpay keys take effect in production
      vi.stubEnv('PAYMENT_MODE', 'simulated');
      vi.stubEnv('ALLOW_SIMULATED_PAYMENTS', 'false');
      vi.stubEnv('RAZORPAY_KEY_ID', `"${TEST_RZP_KEY_ID}"`);
      vi.stubEnv('RAZORPAY_KEY_SECRET', `"${TEST_RZP_KEY_SECRET}"`);
      expect(getPaymentMode()).toBe('razorpay');
      expect(getPaymentProvider()).toBeInstanceOf(RealRazorpayProvider);
    });

    it('allows simulated mode in production only when ALLOW_SIMULATED_PAYMENTS=true and SIMULATED_RAZORPAY_SECRET is set', () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PAYMENT_MODE', 'simulated');
      vi.stubEnv('ALLOW_SIMULATED_PAYMENTS', 'true');
      vi.stubEnv('SIMULATED_RAZORPAY_SECRET', TEST_SIM_SECRET);

      expect(getPaymentMode()).toBe('simulated');
      expect(getPaymentProvider()).toBeInstanceOf(SimulatedRazorpayProvider);
    });

    it('throws on invalid PAYMENT_MODE typos in non-production instead of falling back to simulated', () => {
      vi.stubEnv('NODE_ENV', 'development');
      vi.stubEnv('PAYMENT_MODE', 'razorpay_live');
      expect(() => getPaymentMode()).toThrow(/Invalid PAYMENT_MODE/);
      expect(() => getPaymentProvider()).toThrow(/Invalid PAYMENT_MODE/);
    });
  });

  describe('2. RealRazorpayProvider credential & webhook secret enforcement', () => {
    it('throws in constructor when RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing', () => {
      vi.stubEnv('RAZORPAY_KEY_ID', '');
      vi.stubEnv('RAZORPAY_KEY_SECRET', TEST_RZP_KEY_SECRET);
      expect(() => new RealRazorpayProvider()).toThrow(/Razorpay API keys not configured/);

      vi.stubEnv('RAZORPAY_KEY_ID', TEST_RZP_KEY_ID);
      vi.stubEnv('RAZORPAY_KEY_SECRET', '   ');
      expect(() => new RealRazorpayProvider()).toThrow(/Razorpay API keys not configured/);
    });

    it('throws in verifyWebhook when RAZORPAY_WEBHOOK_SECRET is missing (never falling back to RAZORPAY_KEY_SECRET) and validates against RAZORPAY_WEBHOOK_SECRET', () => {
      vi.stubEnv('RAZORPAY_KEY_ID', TEST_RZP_KEY_ID);
      vi.stubEnv('RAZORPAY_KEY_SECRET', TEST_RZP_KEY_SECRET);
      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', '');

      const provider = new RealRazorpayProvider();
      const rawBody = JSON.stringify({ event: 'payment.captured' });
      const sigWithKeySecret = signBody(rawBody, TEST_RZP_KEY_SECRET);

      expect(() => provider.verifyWebhook(rawBody, sigWithKeySecret)).toThrow(
        'RAZORPAY_WEBHOOK_SECRET is not configured.'
      );

      vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', TEST_RZP_WEBHOOK_SECRET);
      expect(provider.verifyWebhook(rawBody, sigWithKeySecret)).toBe(false);
      expect(provider.verifyWebhook(rawBody, signBody(rawBody, TEST_RZP_WEBHOOK_SECRET))).toBe(
        true
      );
    });
  });

  describe('3. POST /api/payments/create-order pre-transaction validation & reservation cleanup', () => {
    it('fails fast with 503 before prisma.$transaction when ONLINE payment config is invalid in production', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PAYMENT_MODE', 'simulated');
      vi.stubEnv('ALLOW_SIMULATED_PAYMENTS', '');

      const res = await createOrderPOST(
        makeJsonReq('http://localhost/api/payments/create-order', {
          items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 1 }],
          address: baseAddress,
        })
      );

      expect(res.status).toBe(503);
      expect(mockPrisma.productVariant.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      expect(mockPrisma.order.create).not.toHaveBeenCalled();
      errSpy.mockRestore();
    });

    it('invokes releaseExpiredOrderReservations before stock validation in create-order', async () => {
      const staleOrder = {
        id: 'ord_stale_1',
        items: [{ variantId: 'var_1', quantity: 2 }],
        couponRedemptions: [{ couponId: 'coup_1' }],
      };
      mockPrisma.order.findMany.mockResolvedValueOnce([staleOrder]);
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.productVariant.update.mockResolvedValueOnce({});
      mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.couponRedemption.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({});

      mockPrisma.productVariant.findMany.mockResolvedValueOnce([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '18x24',
          frame: 'Teak',
          price: 100000,
          stock: 2,
          product: { id: 'prod_1', title: 'Pichwai', status: 'ACTIVE' },
        },
      ]);
      mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.order.create.mockResolvedValueOnce({
        id: 'ord_new_1',
        orderNumber: 'ORD-2026-NEW1',
        customerName: 'Asha Devi',
        customerEmail: 'asha@example.com',
        total: 219900,
        items: [{ variantId: 'var_1', quantity: 2 }],
        couponRedemptions: [],
      });
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
      mockPrisma.payment.create.mockResolvedValueOnce({ id: 'pay_new_1' });

      const res = await createOrderPOST(
        makeJsonReq('http://localhost/api/payments/create-order', {
          items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 2 }],
          address: baseAddress,
        })
      );

      expect(res.status).toBe(200);
      expect(mockPrisma.order.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_1' },
        data: { stock: { increment: 2 } },
      });
      expect(
        mockPrisma.order.findMany.mock.invocationCallOrder[0]
      ).toBeLessThan(mockPrisma.productVariant.findMany.mock.invocationCallOrder[0]);
    });
  });

  describe('4. releaseExpiredOrderReservations TTL cleanup & concurrency guard', () => {
    it('releases stale ONLINE/CREATED orders and handles concurrent updateMany claim loss idempotently', async () => {
      const now = new Date('2026-12-13T12:00:00Z');
      const staleOrders = [
        {
          id: 'ord_exp_1',
          items: [
            { variantId: 'var_1', quantity: 2 },
            { variantId: 'var_1', quantity: 1 },
          ],
          couponRedemptions: [{ couponId: 'coup_1' }],
        },
        {
          id: 'ord_exp_2',
          items: [{ variantId: 'var_2', quantity: 1 }],
          couponRedemptions: [],
        },
      ];

      mockPrisma.order.findMany.mockResolvedValueOnce(staleOrders);
      mockPrisma.order.updateMany
        .mockResolvedValueOnce({ count: 1 }) // ord_exp_1 claimed
        .mockResolvedValueOnce({ count: 0 }); // ord_exp_2 already claimed concurrently
      mockPrisma.productVariant.update.mockResolvedValueOnce({});
      mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.couponRedemption.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({});

      const released = await releaseExpiredOrderReservations(
        mockPrisma as unknown as PrismaClient,
        { ttlMs: 30 * 60_000, now }
      );

      expect(released).toBe(1);
      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            paymentMethod: 'ONLINE',
            paymentStatus: 'CREATED',
            status: { not: 'CANCELLED' },
            createdAt: { lt: new Date(now.getTime() - 30 * 60_000) },
          },
        })
      );
      expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(1);
      expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_1' },
        data: { stock: { increment: 3 } },
      });
      expect(mockPrisma.coupon.updateMany).toHaveBeenCalledWith({
        where: { id: 'coup_1', usageCount: { gt: 0 } },
        data: { usageCount: { decrement: 1 } },
      });
      expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord_exp_1',
          status: 'CANCELLED',
          changedBy: 'SYSTEM',
        }),
      });
    });
  });

  describe('5. POST /api/payments/webhook validation, failure release & confirmation sync', () => {
    it('returns 400 on malformed JSON without touching DB', async () => {
      const invalidJson = '{not-valid-json';
      const sig = signBody(invalidJson, TEST_SIM_SECRET);

      const res = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', invalidJson, {
          'x-razorpay-signature': sig,
        })
      );

      expect(res.status).toBe(400);
      expect(mockPrisma.payment.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('handles payment.failed atomically, releases reservation, logs PAYMENT_FAILED, and ignores duplicates', async () => {
      const failedPayload = JSON.stringify({
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: 'pay_fail_1',
              order_id: 'order_SIM_fail_1',
              error_description: 'UPI collect request expired',
            },
          },
        },
      });
      const sig = signBody(failedPayload, TEST_SIM_SECRET);

      const createdPaymentRecord = {
        id: 'pay_rec_fail_1',
        orderId: 'ord_fail_1',
        providerOrderId: 'order_SIM_fail_1',
        status: 'CREATED',
        order: {
          id: 'ord_fail_1',
          orderNumber: 'ORD-2026-FAIL1',
          userId: 'usr_1',
          status: 'PLACED',
          paymentStatus: 'CREATED',
          items: [{ variantId: 'var_1', quantity: 2 }],
          couponRedemptions: [{ couponId: 'coup_1' }],
        },
      };

      mockPrisma.payment.findFirst.mockResolvedValueOnce(createdPaymentRecord);
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.productVariant.update.mockResolvedValueOnce({});
      mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.couponRedemption.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_fail_1' });

      const firstRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', failedPayload, {
          'x-razorpay-signature': sig,
        })
      );
      expect(firstRes.status).toBe(200);
      expect(mockPrisma.order.updateMany).toHaveBeenCalledWith({
        where: { id: 'ord_fail_1', paymentStatus: 'CREATED', status: { not: 'CANCELLED' } },
        data: { paymentStatus: 'FAILED', status: 'CANCELLED' },
      });
      expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_1' },
        data: { stock: { increment: 2 } },
      });
      expect(mockPrisma.coupon.updateMany).toHaveBeenCalledWith({
        where: { id: 'coup_1', usageCount: { gt: 0 } },
        data: { usageCount: { decrement: 1 } },
      });
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay_rec_fail_1', status: { notIn: ['PAID', 'FAILED', 'CANCELLED'] } },
        data: {
          status: 'FAILED',
          failureReason: 'UPI collect request expired',
          providerPaymentId: 'pay_fail_1',
        },
      });
      expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord_fail_1',
          status: 'CANCELLED',
          changedBy: 'WEBHOOK',
        }),
      });
      expect(mockLogActivityEvent).toHaveBeenCalledWith({
        eventType: 'PAYMENT_FAILED',
        userId: 'usr_1',
        metadata: {
          orderNumber: 'ORD-2026-FAIL1',
          reason: 'UPI collect request expired',
        },
      });

      // Duplicate delivery after order is already FAILED/CANCELLED -> 200 no-op
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        ...createdPaymentRecord,
        status: 'FAILED',
        order: {
          ...createdPaymentRecord.order,
          status: 'CANCELLED',
          paymentStatus: 'FAILED',
        },
      });
      const dupRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', failedPayload, {
          'x-razorpay-signature': sig,
        })
      );
      expect(dupRes.status).toBe(200);
      expect(mockPrisma.productVariant.update).toHaveBeenCalledTimes(1);
      expect(mockLogActivityEvent).toHaveBeenCalledTimes(1);
    });

    it('rejects payment.captured amount mismatch or non-INR currency with 400 without confirming order', async () => {
      const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      const dbRecord = {
        id: 'pay_rec_amt',
        orderId: 'ord_amt',
        providerOrderId: 'order_SIM_amt',
        amount: 119900,
        status: 'CREATED',
        order: { id: 'ord_amt', status: 'PLACED', paymentStatus: 'CREATED', items: [] },
      };

      // Amount mismatch
      const wrongAmtBody = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_1',
              order_id: 'order_SIM_amt',
              amount: 100,
              currency: 'INR',
            },
          },
        },
      });
      mockPrisma.payment.findFirst.mockResolvedValueOnce(dbRecord);
      const wrongAmtRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', wrongAmtBody, {
          'x-razorpay-signature': signBody(wrongAmtBody, TEST_SIM_SECRET),
        })
      );
      expect(wrongAmtRes.status).toBe(400);

      // Currency mismatch
      const wrongCurrBody = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_1',
              order_id: 'order_SIM_amt',
              amount: 119900,
              currency: 'USD',
            },
          },
        },
      });
      mockPrisma.payment.findFirst.mockResolvedValueOnce(dbRecord);
      const wrongCurrRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', wrongCurrBody, {
          'x-razorpay-signature': signBody(wrongCurrBody, TEST_SIM_SECRET),
        })
      );
      expect(wrongCurrRes.status).toBe(400);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
      errSpy.mockRestore();
    });

    it('persists method/fee, clears cart, and sends confirmation email on webhook capture; subsequent verify is idempotent without duplicate email', async () => {
      const captureBody = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'pay_SIM_cap_1',
              order_id: 'order_SIM_cap_1',
              amount: 119900,
              currency: 'INR',
              method: 'upi',
              fee: 2360,
            },
          },
        },
      });
      const sig = signBody(captureBody, TEST_SIM_SECRET);

      const orderData = {
        id: 'ord_cap_1',
        orderNumber: 'ORD-2026-CAP1',
        userId: 'usr_1',
        customerName: 'Asha Devi',
        customerEmail: 'asha@example.com',
        shippingAddress: JSON.stringify({
          addressLine1: '12 Temple Gate Road',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
        }),
        total: 119900,
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        items: [
          {
            variantId: 'var_1',
            quantity: 1,
            titleSnapshot: 'Shreenathji Pichwai',
            sizeSnapshot: '18x24',
            frameSnapshot: 'Teak',
            priceSnapshot: 100000,
          },
        ],
      };

      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_rec_cap_1',
        orderId: 'ord_cap_1',
        providerOrderId: 'order_SIM_cap_1',
        amount: 119900,
        status: 'CREATED',
        order: orderData,
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_cap_1' });

      const webhookRes = await webhookPOST(
        makeJsonReq('http://localhost/api/payments/webhook', captureBody, {
          'x-razorpay-signature': sig,
        })
      );
      expect(webhookRes.status).toBe(200);
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay_rec_cap_1', status: { not: 'PAID' } },
        data: {
          status: 'PAID',
          providerPaymentId: 'pay_SIM_cap_1',
          method: 'UPI',
          fee: 2360,
        },
      });
      expect(mockPrisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { userId: 'usr_1' } });
      expect(mockSendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
      expect(mockSendOrderConfirmationEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          orderNumber: 'ORD-2026-CAP1',
          customerEmail: 'asha@example.com',
          total: 119900,
        })
      );

      // Subsequent client POST /api/payments/verify sees order already PAID -> 200 idempotent, no duplicate email
      const verifySig = new SimulatedRazorpayProvider().generateSimulatedSignature(
        'order_SIM_cap_1',
        'pay_SIM_cap_1'
      );
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        ...orderData,
        paymentStatus: 'PAID',
        status: 'CONFIRMED',
        payments: [{ id: 'pay_rec_cap_1', providerOrderId: 'order_SIM_cap_1' }],
        couponRedemptions: [],
      });

      const verifyRes = await verifyPOST(
        makeJsonReq('http://localhost/api/payments/verify', {
          orderId: 'ord_cap_1',
          providerOrderId: 'order_SIM_cap_1',
          paymentId: 'pay_SIM_cap_1',
          signature: verifySig,
        })
      );
      expect(verifyRes.status).toBe(200);
      expect((await verifyRes.json()).message).toBe('Payment already verified');
      expect(mockSendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
    });
  });
});

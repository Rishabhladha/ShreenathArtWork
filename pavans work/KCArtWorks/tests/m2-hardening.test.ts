import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import bcrypt from 'bcryptjs';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  account: {
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  session: {
    deleteMany: vi.fn(),
  },
  passwordResetOtp: {
    deleteMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  emailVerificationOtp: {
    deleteMany: vi.fn(),
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    updateMany: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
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
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  payment: {
    findFirst: vi.fn(),
    create: vi.fn(),
    updateMany: vi.fn(),
  },
  refund: {
    create: vi.fn(),
    update: vi.fn(),
    findMany: vi.fn(),
  },
  orderStatusHistory: {
    create: vi.fn(),
  },
  address: {
    findFirst: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
  },
}));

const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockRequireAdminSession = vi.hoisted(() => vi.fn());
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogAuditAction = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSendPasswordResetOtpEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSendEmailVerificationOtpEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSendOrderConfirmationEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockPaymentProvider = vi.hoisted(() => ({
  createOrder: vi.fn(),
  verifyPayment: vi.fn(),
  verifyWebhook: vi.fn(),
  refund: vi.fn(),
}));
const mockReleaseOrderReservation = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/auth', () => ({
  getServerAuthSession: mockGetServerAuthSession,
  requireAdminSession: mockRequireAdminSession,
}));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@/lib/audit', () => ({ logAuditAction: mockLogAuditAction }));
vi.mock('@/lib/email', () => ({
  sendPasswordResetOtpEmail: mockSendPasswordResetOtpEmail,
  sendEmailVerificationOtpEmail: mockSendEmailVerificationOtpEmail,
  sendOrderConfirmationEmail: mockSendOrderConfirmationEmail,
}));
vi.mock('@/lib/payments', () => ({
  getPaymentProvider: () => mockPaymentProvider,
}));
vi.mock('@/lib/payments/reservation', () => ({
  releaseOrderReservation: mockReleaseOrderReservation,
}));

import { POST as resetSendOtpPOST } from '@/app/api/auth/reset-password/send-otp/route';
import { POST as resetVerifyOtpPOST } from '@/app/api/auth/reset-password/verify-otp/route';
import { POST as resetPasswordPOST } from '@/app/api/auth/reset-password/reset/route';
import { POST as registerPOST } from '@/app/api/account/register/route';
import { POST as emailSendOtpPOST } from '@/app/api/auth/verify-email/send-otp/route';
import { POST as emailVerifyOtpPOST } from '@/app/api/auth/verify-email/verify-otp/route';
import { POST as activityPOST } from '@/app/api/activity/route';
import { POST as createOrderPOST } from '@/app/api/payments/create-order/route';
import { POST as verifyPaymentPOST } from '@/app/api/payments/verify/route';
import { POST as failPaymentPOST } from '@/app/api/payments/fail/route';
import { POST as simulateSignaturePOST } from '@/app/api/payments/simulate-signature/route';
import { POST as webhookPOST } from '@/app/api/payments/webhook/route';
import { PUT as adminOrderPUT } from '@/app/api/admin/orders/[id]/route';

function makeJsonReq(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

describe('M2 Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  describe('R1.4 Password Reset & OTP Hardening', () => {
    it('rate-limits reset-password/send-otp and rejects malformed JSON with 400', async () => {
      mockCheckRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
      const res429 = await resetSendOtpPOST(makeJsonReq({ email: 'a@b.com' }));
      expect(res429.status).toBe(429);

      const res400 = await resetSendOtpPOST(makeJsonReq('{invalid'));
      expect(res400.status).toBe(400);
    });

    it('returns identical generic 200 for missing, inactive, and active users without devOtp', async () => {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      const missingRes = await resetSendOtpPOST(makeJsonReq({ email: 'missing@example.com' }));
      const missingJson = await missingRes.json();
      expect(missingRes.status).toBe(200);
      expect(missingJson.devOtp).toBeUndefined();
      expect(mockSendPasswordResetOtpEmail).not.toHaveBeenCalled();

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'u1',
        name: 'Inactive',
        email: 'inactive@example.com',
        isActive: false,
      });
      const inactiveRes = await resetSendOtpPOST(makeJsonReq({ email: 'inactive@example.com' }));
      const inactiveJson = await inactiveRes.json();
      expect(inactiveRes.status).toBe(200);
      expect(inactiveJson).toEqual(missingJson);

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'u2',
        name: 'Asha',
        email: 'asha@example.com',
        isActive: true,
      });
      const activeRes = await resetSendOtpPOST(makeJsonReq({ email: 'asha@example.com' }));
      const activeJson = await activeRes.json();
      expect(activeRes.status).toBe(200);
      expect(activeJson).toEqual(missingJson);
      expect(activeJson.devOtp).toBeUndefined();
      expect(mockSendPasswordResetOtpEmail).toHaveBeenCalledTimes(1);
      const sentOtp = mockSendPasswordResetOtpEmail.mock.calls[0][0].otp;
      expect(sentOtp).toMatch(/^\d{6}$/);
      expect(mockLogActivityEvent).toHaveBeenCalledTimes(1);
    });

    it('rejects non-string payloads and enforces atomic attempt cap on reset-password/verify-otp', async () => {
      const badRes = await resetVerifyOtpPOST(makeJsonReq({ email: { bad: 1 }, otp: '123456' }));
      expect(badRes.status).toBe(400);

      const otpHash = await bcrypt.hash('654321', 10);
      mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
        id: 'otp_1',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 5,
        used: false,
      });
      mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 0 });
      mockPrisma.passwordResetOtp.findUnique.mockResolvedValueOnce({ attempts: 5 });

      const lockedRes = await resetVerifyOtpPOST(
        makeJsonReq({ email: 'asha@example.com', otp: '654321' })
      );
      expect(lockedRes.status).toBe(429);

      // Valid 5th attempt releases its own claim so step 3 (reset) can still succeed
      mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
        id: 'otp_1',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 4,
        used: false,
      });
      mockPrisma.passwordResetOtp.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 1 });

      const okRes = await resetVerifyOtpPOST(
        makeJsonReq({ email: 'asha@example.com', otp: '654321' })
      );
      expect(okRes.status).toBe(200);
      expect(mockPrisma.passwordResetOtp.updateMany).toHaveBeenNthCalledWith(3, {
        where: { id: 'otp_1', attempts: { gt: 0 } },
        data: { attempts: { decrement: 1 } },
      });
    });

    it('consumes OTP atomically, hashes password, and deletes user sessions on reset-password/reset', async () => {
      const otpHash = await bcrypt.hash('112233', 10);
      mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
        id: 'otp_2',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        used: false,
      });
      mockPrisma.passwordResetOtp.updateMany
        .mockResolvedValueOnce({ count: 1 }) // attemptClaim
        .mockResolvedValueOnce({ count: 1 }); // usedClaim inside tx
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u2' });
      mockPrisma.account.findFirst.mockResolvedValueOnce({ id: 'acc_1' });

      const res = await resetPasswordPOST(
        makeJsonReq({
          email: 'asha@example.com',
          otp: '112233',
          newPassword: 'newStrongPassword1',
        })
      );
      expect(res.status).toBe(200);
      expect(mockPrisma.account.update).toHaveBeenCalledTimes(1);
      expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({ where: { userId: 'u2' } });
      expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
      expect(mockLogActivityEvent).toHaveBeenCalledWith(
        expect.objectContaining({ eventType: 'PASSWORD_RESET_SUCCESS', userId: 'u2' })
      );
    });

    it('guards register, verify-email/send-otp, and verify-email/verify-otp against malformed bodies and OTP replay', async () => {
      expect((await registerPOST(makeJsonReq('bad-json'))).status).toBe(400);
      expect((await emailSendOtpPOST(makeJsonReq([]))).status).toBe(400);
      expect((await emailVerifyOtpPOST(makeJsonReq({ email: {}, otp: '123456' }))).status).toBe(400);

      const otpHash = await bcrypt.hash('998877', 10);
      mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
        id: 'eotp_1',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        used: false,
      });
      mockPrisma.emailVerificationOtp.updateMany
        .mockResolvedValueOnce({ count: 1 }) // attemptClaim
        .mockResolvedValueOnce({ count: 0 }); // already consumed concurrently

      const replayRes = await emailVerifyOtpPOST(
        makeJsonReq({ email: 'asha@example.com', otp: '998877' })
      );
      expect(replayRes.status).toBe(400);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('rate-limits register and verify-email/send-otp (429) and dispatches 6-digit OTPs on 200', async () => {
      mockCheckRateLimit.mockResolvedValueOnce({
        success: false,
        remaining: 0,
        resetAt: Date.now() + 60_000,
      });
      const reg429 = await registerPOST(
        makeJsonReq({
          name: 'Asha',
          email: 'asha@example.com',
          phone: '9876543210',
          password: 'password123',
        })
      );
      expect(reg429.status).toBe(429);

      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({ id: 'u_reg', email: 'asha@example.com' });
      const reg200 = await registerPOST(
        makeJsonReq({
          name: 'Asha',
          email: 'asha@example.com',
          phone: '9876543210',
          password: 'password123',
        })
      );
      expect(reg200.status).toBe(200);
      expect(mockPrisma.account.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.emailVerificationOtp.create).toHaveBeenCalledTimes(1);
      expect(mockSendEmailVerificationOtpEmail).toHaveBeenCalledTimes(1);
      expect(mockSendEmailVerificationOtpEmail.mock.calls[0][0].otp).toMatch(/^\d{6}$/);

      mockCheckRateLimit.mockResolvedValueOnce({
        success: false,
        remaining: 0,
        resetAt: Date.now() + 60_000,
      });
      const send429 = await emailSendOtpPOST(makeJsonReq({ email: 'asha@example.com' }));
      expect(send429.status).toBe(429);

      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 'u_reg',
        name: 'Asha',
        email: 'asha@example.com',
        emailVerified: false,
        isActive: true,
      });
      const send200 = await emailSendOtpPOST(makeJsonReq({ email: 'asha@example.com' }));
      expect(send200.status).toBe(200);
      expect(mockSendEmailVerificationOtpEmail).toHaveBeenCalledTimes(2);
      expect(mockSendEmailVerificationOtpEmail.mock.calls[1][0].otp).toMatch(/^\d{6}$/);
    });

    it('enforces 429 lockout and verifies emailVerified=true on verify-email/verify-otp', async () => {
      const otpHash = await bcrypt.hash('246810', 10);
      mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
        id: 'eotp_lock',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 5,
        used: false,
      });
      mockPrisma.emailVerificationOtp.updateMany.mockResolvedValueOnce({ count: 0 });
      mockPrisma.emailVerificationOtp.findUnique.mockResolvedValueOnce({ attempts: 5 });

      const lockedRes = await emailVerifyOtpPOST(
        makeJsonReq({ email: 'asha@example.com', otp: '246810' })
      );
      expect(lockedRes.status).toBe(429);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();

      mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
        id: 'eotp_ok',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        used: false,
      });
      mockPrisma.emailVerificationOtp.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 1 });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'u2',
        email: 'asha@example.com',
        name: 'Asha',
      });

      const okRes = await emailVerifyOtpPOST(
        makeJsonReq({ email: 'asha@example.com', otp: '246810' })
      );
      expect(okRes.status).toBe(200);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { email: 'asha@example.com' },
        data: { emailVerified: true },
      });
      expect(mockPrisma.auditLog.create).toHaveBeenCalledTimes(1);
    });

    it('rejects reset-password/reset on 429 lockout, wrong OTP, and concurrent replay', async () => {
      const otpHash = await bcrypt.hash('112233', 10);

      // 429 lockout (attempts >= 5)
      mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
        id: 'otp_lock',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 5,
        used: false,
      });
      mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 0 });
      mockPrisma.passwordResetOtp.findUnique.mockResolvedValueOnce({ attempts: 5 });

      const lockedRes = await resetPasswordPOST(
        makeJsonReq({
          email: 'asha@example.com',
          otp: '112233',
          newPassword: 'newStrongPassword1',
        })
      );
      expect(lockedRes.status).toBe(429);
      expect(mockPrisma.account.update).not.toHaveBeenCalled();
      expect(mockPrisma.session.deleteMany).not.toHaveBeenCalled();

      // 400 wrong OTP
      mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
        id: 'otp_wrong',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        used: false,
      });
      mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 1 });

      const wrongRes = await resetPasswordPOST(
        makeJsonReq({
          email: 'asha@example.com',
          otp: '000000',
          newPassword: 'newStrongPassword1',
        })
      );
      expect(wrongRes.status).toBe(400);
      expect(mockPrisma.account.update).not.toHaveBeenCalled();
      expect(mockPrisma.session.deleteMany).not.toHaveBeenCalled();

      // 400 concurrent replay (usedClaim count === 0)
      mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
        id: 'otp_replay',
        email: 'asha@example.com',
        otpHash,
        expiresAt: new Date(Date.now() + 60_000),
        attempts: 0,
        used: false,
      });
      mockPrisma.passwordResetOtp.updateMany
        .mockResolvedValueOnce({ count: 1 })
        .mockResolvedValueOnce({ count: 0 });
      mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u2' });

      const replayRes = await resetPasswordPOST(
        makeJsonReq({
          email: 'asha@example.com',
          otp: '112233',
          newPassword: 'newStrongPassword1',
        })
      );
      expect(replayRes.status).toBe(400);
      expect(mockPrisma.account.update).not.toHaveBeenCalled();
      expect(mockPrisma.session.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('R1.5 Activity Telemetry', () => {
    it('enforces rate limit, allowed event whitelist, sessionId length, and metadata 2KB cap', async () => {
      mockCheckRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
      expect((await activityPOST(makeJsonReq({ eventType: 'PRODUCT_VIEW' }))).status).toBe(429);

      expect((await activityPOST(makeJsonReq({ eventType: 'ORDER_PLACED' }))).status).toBe(400);
      expect((await activityPOST(makeJsonReq({ eventType: 'SIGNUP' }))).status).toBe(400);
      expect(
        (
          await activityPOST(
            makeJsonReq({ eventType: 'PRODUCT_VIEW', sessionId: 'x'.repeat(129) })
          )
        ).status
      ).toBe(400);
      expect(
        (
          await activityPOST(
            makeJsonReq({ eventType: 'PRODUCT_VIEW', metadata: { blob: 'a'.repeat(2100) } })
          )
        ).status
      ).toBe(400);

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'u1' } });
      const okRes = await activityPOST(
        makeJsonReq({
          eventType: 'PRODUCT_VIEW',
          sessionId: 'sess_123',
          metadata: { productId: 'p1' },
        })
      );
      expect(okRes.status).toBe(200);
      expect(mockLogActivityEvent).toHaveBeenCalledWith({
        eventType: 'PRODUCT_VIEW',
        userId: 'u1',
        sessionId: 'sess_123',
        metadata: { productId: 'p1' },
      });
    });

    it('accepts ADD_TO_CART and CHECKOUT_STARTED (200) and rejects non-object metadata (400)', async () => {
      expect(
        (await activityPOST(makeJsonReq({ eventType: 'PRODUCT_VIEW', metadata: [] }))).status
      ).toBe(400);
      expect(
        (await activityPOST(makeJsonReq({ eventType: 'PRODUCT_VIEW', metadata: 'str' }))).status
      ).toBe(400);

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'u1' } });
      const cartRes = await activityPOST(
        makeJsonReq({
          eventType: 'ADD_TO_CART',
          sessionId: 'sess_cart',
          metadata: { variantId: 'var_1', quantity: 2 },
        })
      );
      expect(cartRes.status).toBe(200);
      expect(mockLogActivityEvent).toHaveBeenCalledWith({
        eventType: 'ADD_TO_CART',
        userId: 'u1',
        sessionId: 'sess_cart',
        metadata: { variantId: 'var_1', quantity: 2 },
      });

      mockGetServerAuthSession.mockResolvedValueOnce(null);
      const checkoutRes = await activityPOST(
        makeJsonReq({
          eventType: 'CHECKOUT_STARTED',
          sessionId: 'sess_chk',
          metadata: { itemCount: 1 },
        })
      );
      expect(checkoutRes.status).toBe(200);
      expect(mockLogActivityEvent).toHaveBeenCalledWith({
        eventType: 'CHECKOUT_STARTED',
        userId: undefined,
        sessionId: 'sess_chk',
        metadata: { itemCount: 1 },
      });
    });
  });

  describe('R1.2 & R2.2 Payment Routes Auth, Binding & Concurrency', () => {
    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it('returns 409 when coupon usageLimit is exhausted concurrently in create-order and releases reservation on gateway failure', async () => {
      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'u1' } });
      mockPrisma.siteSettings.findFirst.mockResolvedValue(null);
      mockPrisma.productVariant.findMany.mockResolvedValue([
        {
          id: 'var_1',
          productId: 'prod_1',
          size: '12x16',
          frame: 'Teak',
          price: 100000,
          stock: 5,
          product: { title: 'Pichwai', status: 'ACTIVE' },
        },
      ]);
      mockPrisma.coupon.findUnique.mockResolvedValue({
        id: 'coup_1',
        code: 'ART10',
        discountType: 'PERCENT',
        discountValue: 10,
        minOrderValue: 0,
        maxDiscount: null,
        usageLimit: 1,
        usageCount: 0,
        isActive: true,
        expiresAt: null,
      });
      mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 0 });

      const validPayload = {
        items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 1 }],
        address: {
          customerName: 'Asha',
          customerEmail: 'asha@example.com',
          customerPhone: '9876543210',
          addressLine1: '12 Temple Road',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
          paymentMethod: 'ONLINE',
          couponCode: 'ART10',
        },
      };

      const conflictRes = await createOrderPOST(makeJsonReq(validPayload));
      expect(conflictRes.status).toBe(409);

      // Gateway failure rollback calls releaseOrderReservation guarded by atomic claim
      mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
      const createdOrder = {
        id: 'ord_1',
        orderNumber: 'ORD-2026-TEST',
        customerName: 'Asha',
        customerEmail: 'asha@example.com',
        total: 90000,
        items: [{ variantId: 'var_1', quantity: 1 }],
        couponRedemptions: [{ couponId: 'coup_1' }],
      };
      mockPrisma.order.create.mockResolvedValueOnce(createdOrder);
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
      mockPaymentProvider.createOrder.mockRejectedValueOnce(new Error('Gateway timeout'));
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const gatewayFailRes = await createOrderPOST(makeJsonReq(validPayload));
      expect(gatewayFailRes.status).toBe(502);
      expect(mockReleaseOrderReservation).toHaveBeenCalledWith(mockPrisma, createdOrder);

      // Payment intent persistence failure after gateway order creation also rolls back reservation
      mockReleaseOrderReservation.mockClear();
      mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
      mockPrisma.order.create.mockResolvedValueOnce(createdOrder);
      mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
      mockPaymentProvider.createOrder.mockResolvedValueOnce({
        providerOrderId: 'order_SIM_persist_fail',
        amount: 90000,
        currency: 'INR',
        receipt: 'ORD-2026-TEST',
      });
      mockPrisma.payment.create.mockRejectedValueOnce(new Error('DB write error'));
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const persistFailRes = await createOrderPOST(makeJsonReq(validPayload));
      expect(persistFailRes.status).toBe(500);
      expect(mockReleaseOrderReservation).toHaveBeenCalledWith(mockPrisma, createdOrder);
    });

    it('enforces auth, ownership, providerOrderId binding, and atomic claims on /api/payments/verify', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce(null);
      expect(
        (
          await verifyPaymentPOST(
            makeJsonReq({
              orderId: 'ord_1',
              providerOrderId: 'rzp_1',
              paymentId: 'pay_1',
              signature: 'sig_1',
            })
          )
        ).status
      ).toBe(401);

      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'attacker' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        userId: 'owner_1',
        paymentMethod: 'COD',
        paymentStatus: 'PAID',
        payments: [],
        items: [],
        couponRedemptions: [],
      });
      expect(
        (
          await verifyPaymentPOST(
            makeJsonReq({
              orderId: 'ord_1',
              providerOrderId: 'rzp_1',
              paymentId: 'pay_1',
              signature: 'sig_1',
            })
          )
        ).status
      ).toBe(403);

      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'owner_1' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        payments: [{ providerOrderId: 'rzp_real' }],
        items: [],
        couponRedemptions: [],
      });
      expect(
        (
          await verifyPaymentPOST(
            makeJsonReq({
              orderId: 'ord_1',
              providerOrderId: 'rzp_other_order',
              paymentId: 'pay_1',
              signature: 'sig_1',
            })
          )
        ).status
      ).toBe(400);

      // Concurrent fail beat valid verify -> 409 and no confirmation email
      mockPrisma.order.findUnique
        .mockResolvedValueOnce({
          id: 'ord_1',
          orderNumber: 'ORD-1',
          userId: 'owner_1',
          paymentMethod: 'ONLINE',
          paymentStatus: 'CREATED',
          status: 'PLACED',
          payments: [{ providerOrderId: 'rzp_real' }],
          items: [],
          couponRedemptions: [],
          shippingAddress: '{}',
        })
        .mockResolvedValueOnce({
          status: 'CANCELLED',
          paymentStatus: 'CANCELLED',
          orderNumber: 'ORD-1',
        });
      mockPaymentProvider.verifyPayment.mockResolvedValueOnce({ isValid: true });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

      const raceRes = await verifyPaymentPOST(
        makeJsonReq({
          orderId: 'ord_1',
          providerOrderId: 'rzp_real',
          paymentId: 'pay_1',
          signature: 'sig_1',
        })
      );
      expect(raceRes.status).toBe(409);
      expect(mockSendOrderConfirmationEmail).not.toHaveBeenCalled();
    });

    it('enforces auth, ownership, and atomic transition on /api/payments/fail', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce(null);
      expect((await failPaymentPOST(makeJsonReq({ orderId: 'ord_1' }))).status).toBe(401);

      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'owner_1' } });
      mockPrisma.order.findUnique
        .mockResolvedValueOnce({
          id: 'ord_1',
          userId: 'owner_1',
          paymentMethod: 'ONLINE',
          paymentStatus: 'PAID',
          status: 'CONFIRMED',
          items: [],
          couponRedemptions: [],
        })
        .mockResolvedValueOnce({ paymentStatus: 'PAID' });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

      const paidRes = await failPaymentPOST(makeJsonReq({ orderId: 'ord_1', reason: 'cancelled' }));
      expect(paidRes.status).toBe(409);
      expect(mockReleaseOrderReservation).not.toHaveBeenCalled();
    });

    it('blocks simulate-signature unconditionally in production and checks ownership in dev', async () => {
      vi.stubEnv('NODE_ENV', 'production');
      vi.stubEnv('PAYMENT_MODE', 'simulated');
      expect(
        (await simulateSignaturePOST(makeJsonReq({ orderId: 'rzp_1', paymentId: 'pay_1' }))).status
      ).toBe(403);

      vi.stubEnv('NODE_ENV', 'test');
      mockGetServerAuthSession.mockResolvedValueOnce(null);
      expect(
        (await simulateSignaturePOST(makeJsonReq({ orderId: 'rzp_1', paymentId: 'pay_1' }))).status
      ).toBe(401);

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'attacker' } });
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'p1',
        order: { userId: 'owner_1' },
      });
      expect(
        (await simulateSignaturePOST(makeJsonReq({ orderId: 'rzp_1', paymentId: 'pay_1' }))).status
      ).toBe(403);

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'owner_1' } });
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'p1',
        order: { userId: 'owner_1' },
      });
      const okRes = await simulateSignaturePOST(
        makeJsonReq({ orderId: 'rzp_1', paymentId: 'pay_1' })
      );
      expect(okRes.status).toBe(200);
      expect((await okRes.json()).signature).toBeTruthy();
    });

    it('guards webhook payment.captured idempotently against cancelled/concurrent orders', async () => {
      mockPaymentProvider.verifyWebhook.mockReturnValue(true);
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_rec_1',
        orderId: 'ord_1',
        order: { status: 'PLACED', paymentStatus: 'CREATED' },
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

      const res = await webhookPOST(
        makeJsonReq({
          event: 'payment.captured',
          payload: { payment: { entity: { order_id: 'rzp_1', id: 'pay_1' } } },
        })
      );
      expect(res.status).toBe(200);
      expect(mockPrisma.payment.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.orderStatusHistory.create).not.toHaveBeenCalled();
    });

    it('handles verify invalid signature release (400), happy-path (200), idempotent PAID (200), CANCELLED order (400), and empty payments (400)', async () => {
      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'owner_1' } });

      // Empty payments: [] -> 400
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        payments: [],
        items: [],
        couponRedemptions: [],
      });
      const emptyPaymentsRes = await verifyPaymentPOST(
        makeJsonReq({
          orderId: 'ord_1',
          providerOrderId: 'rzp_real',
          paymentId: 'pay_1',
          signature: 'sig_1',
        })
      );
      expect(emptyPaymentsRes.status).toBe(400);

      // CANCELLED order checked before PAID idempotency -> 400
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'PAID',
        status: 'CANCELLED',
        payments: [{ providerOrderId: 'rzp_real' }],
        items: [],
        couponRedemptions: [],
      });
      const cancelledPaidRes = await verifyPaymentPOST(
        makeJsonReq({
          orderId: 'ord_1',
          providerOrderId: 'rzp_real',
          paymentId: 'pay_1',
          signature: 'sig_1',
        })
      );
      expect(cancelledPaidRes.status).toBe(400);

      // Idempotent PAID (non-cancelled) -> 200 without re-verifying or re-emailing
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'PAID',
        status: 'CONFIRMED',
        payments: [{ providerOrderId: 'rzp_real' }],
        items: [],
        couponRedemptions: [],
      });
      const idempotentPaidRes = await verifyPaymentPOST(
        makeJsonReq({
          orderId: 'ord_1',
          providerOrderId: 'rzp_real',
          paymentId: 'pay_1',
          signature: 'sig_1',
        })
      );
      expect(idempotentPaidRes.status).toBe(200);
      expect(mockPaymentProvider.verifyPayment).not.toHaveBeenCalled();
      expect(mockSendOrderConfirmationEmail).not.toHaveBeenCalled();

      // Invalid signature -> 400 and calls releaseOrderReservation
      const invalidOrder = {
        id: 'ord_1',
        orderNumber: 'ORD-1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        payments: [{ providerOrderId: 'rzp_real' }],
        items: [{ variantId: 'var_1', quantity: 2 }],
        couponRedemptions: [{ couponId: 'coup_1' }],
      };
      mockPrisma.order.findUnique.mockResolvedValueOnce(invalidOrder);
      mockPaymentProvider.verifyPayment.mockResolvedValueOnce({ isValid: false });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const invalidSigRes = await verifyPaymentPOST(
        makeJsonReq({
          orderId: 'ord_1',
          providerOrderId: 'rzp_real',
          paymentId: 'pay_bad',
          signature: 'sig_bad',
        })
      );
      expect(invalidSigRes.status).toBe(400);
      expect(mockReleaseOrderReservation).toHaveBeenCalledWith(mockPrisma, invalidOrder);
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { orderId: 'ord_1', providerOrderId: 'rzp_real' },
        data: expect.objectContaining({ status: 'FAILED', providerPaymentId: 'pay_bad' }),
      });

      // Valid signature happy path -> 200 + confirmation email
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_2',
        orderNumber: 'ORD-2',
        userId: 'owner_1',
        customerName: 'Asha',
        customerEmail: 'asha@example.com',
        total: 50000,
        shippingAddress: JSON.stringify({
          addressLine1: '12 Temple Rd',
          city: 'Jaipur',
          state: 'RJ',
          postalCode: '302001',
        }),
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        payments: [{ providerOrderId: 'rzp_2' }],
        items: [
          {
            titleSnapshot: 'Pichwai',
            sizeSnapshot: '12x16',
            frameSnapshot: 'Teak',
            quantity: 1,
            priceSnapshot: 50000,
          },
        ],
        couponRedemptions: [],
      });
      mockPaymentProvider.verifyPayment.mockResolvedValueOnce({
        isValid: true,
        method: 'UPI',
        fee: 100,
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const okRes = await verifyPaymentPOST(
        makeJsonReq({
          orderId: 'ord_2',
          providerOrderId: 'rzp_2',
          paymentId: 'pay_ok',
          signature: 'sig_ok',
        })
      );
      expect(okRes.status).toBe(200);
      expect(mockSendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
    });

    it('enforces non-owner 403, happy-path reservation release (200), and idempotent repeat-fail (200) on /api/payments/fail', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'attacker' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        items: [],
        couponRedemptions: [],
      });
      expect(
        (await failPaymentPOST(makeJsonReq({ orderId: 'ord_1', reason: 'cancelled' }))).status
      ).toBe(403);

      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'owner_1' } });
      const activeOrder = {
        id: 'ord_1',
        orderNumber: 'ORD-1',
        userId: 'owner_1',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        status: 'PLACED',
        items: [{ variantId: 'var_1', quantity: 1 }],
        couponRedemptions: [{ couponId: 'coup_1' }],
      };
      mockPrisma.order.findUnique.mockResolvedValueOnce(activeOrder);
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const okFailRes = await failPaymentPOST(
        makeJsonReq({ orderId: 'ord_1', reason: 'cancelled', providerPaymentId: 'pay_can' })
      );
      expect(okFailRes.status).toBe(200);
      expect(mockReleaseOrderReservation).toHaveBeenCalledWith(mockPrisma, activeOrder);

      vi.clearAllMocks();
      mockPrisma.$transaction.mockImplementation(
        async (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma)
      );
      mockGetServerAuthSession.mockResolvedValue({ user: { id: 'owner_1' } });
      mockPrisma.order.findUnique
        .mockResolvedValueOnce({
          id: 'ord_1',
          orderNumber: 'ORD-1',
          userId: 'owner_1',
          paymentMethod: 'ONLINE',
          paymentStatus: 'CANCELLED',
          status: 'CANCELLED',
          items: [],
          couponRedemptions: [],
        })
        .mockResolvedValueOnce({ paymentStatus: 'CANCELLED' });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

      const repeatFailRes = await failPaymentPOST(
        makeJsonReq({ orderId: 'ord_1', reason: 'cancelled' })
      );
      expect(repeatFailRes.status).toBe(200);
      expect(mockReleaseOrderReservation).not.toHaveBeenCalled();
    });

    it('rejects invalid webhook signature (400), confirms CREATED order on payment.captured, and logs Late payment received for CANCELLED order', async () => {
      mockPaymentProvider.verifyWebhook.mockReturnValueOnce(false);
      const badSigRes = await webhookPOST(
        makeJsonReq({ event: 'payment.captured' }, { 'x-razorpay-signature': 'bad' })
      );
      expect(badSigRes.status).toBe(400);

      // Happy path CREATED -> PAID/CONFIRMED
      mockPaymentProvider.verifyWebhook.mockReturnValueOnce(true);
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_rec_1',
        orderId: 'ord_1',
        order: { status: 'PLACED', paymentStatus: 'CREATED' },
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const okWebhookRes = await webhookPOST(
        makeJsonReq({
          event: 'payment.captured',
          payload: { payment: { entity: { order_id: 'rzp_1', id: 'pay_1' } } },
        })
      );
      expect(okWebhookRes.status).toBe(200);
      expect(mockPrisma.order.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ord_1', paymentStatus: { in: ['CREATED', 'PENDING'] }, status: { not: 'CANCELLED' } },
          data: { paymentStatus: 'PAID', status: 'CONFIRMED' },
        })
      );
      expect(mockPrisma.payment.updateMany).toHaveBeenCalledWith({
        where: { id: 'pay_rec_1', status: { not: 'PAID' } },
        data: { status: 'PAID', providerPaymentId: 'pay_1' },
      });
      expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ orderId: 'ord_1', status: 'CONFIRMED', changedBy: 'WEBHOOK' }),
      });

      // CANCELLED order -> Late payment received without confirming order
      vi.clearAllMocks();
      mockPrisma.$transaction.mockImplementation(
        async (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma)
      );
      mockPaymentProvider.verifyWebhook.mockReturnValueOnce(true);
      mockPrisma.payment.findFirst.mockResolvedValueOnce({
        id: 'pay_rec_2',
        orderId: 'ord_2',
        order: { status: 'CANCELLED', paymentStatus: 'CANCELLED' },
      });
      mockPrisma.payment.updateMany.mockResolvedValueOnce({ count: 1 });

      const lateWebhookRes = await webhookPOST(
        makeJsonReq({
          event: 'payment.captured',
          payload: { payment: { entity: { order_id: 'rzp_2', id: 'pay_late' } } },
        })
      );
      expect(lateWebhookRes.status).toBe(200);
      const lateJson = await lateWebhookRes.json();
      expect(lateJson.warning).toBe('Payment captured for cancelled order');
      expect(mockPrisma.order.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.orderStatusHistory.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          orderId: 'ord_2',
          status: 'CANCELLED',
          note: expect.stringContaining('Late payment received (pay_late)'),
          changedBy: 'WEBHOOK',
        }),
      });
    });
  });

  describe('R2.3 Admin Orders Status Validation & Refund Lifecycle', () => {
    it('validates update_status with Zod and guards CANCELLED restocking atomically', async () => {
      mockRequireAdminSession.mockResolvedValue({ user: { id: 'adm_1', email: 'admin@kc.test' } });
      mockPrisma.order.findUnique.mockResolvedValue({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        status: 'PLACED',
        courierName: null,
        trackingNumber: null,
        items: [{ variantId: 'var_1', quantity: 2 }],
        payments: [],
        refunds: [],
      });

      const invalidStatusRes = await adminOrderPUT(
        makeJsonReq({ action: 'update_status', status: 'BOGUS' }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(invalidStatusRes.status).toBe(400);

      // Concurrent cancellation already happened -> count === 0 -> 400 and no restock
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });
      const alreadyCancelledRes = await adminOrderPUT(
        makeJsonReq({ action: 'update_status', status: 'CANCELLED' }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(alreadyCancelledRes.status).toBe(400);
      expect(mockPrisma.productVariant.update).not.toHaveBeenCalled();
    });

    it('rejects refundAmount 0, inserts PENDING Refund before provider.refund, and marks FAILED on gateway error', async () => {
      mockRequireAdminSession.mockResolvedValue({ user: { id: 'adm_1', email: 'admin@kc.test' } });
      mockPrisma.order.findUnique.mockResolvedValue({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        status: 'CONFIRMED',
        paymentMethod: 'ONLINE',
        paymentStatus: 'PAID',
        total: 100000,
        items: [],
        payments: [{ id: 'pay_1', providerPaymentId: 'rzp_pay_1' }],
        refunds: [],
      });

      // Zero refundAmount must be rejected with 400 rather than defaulting to full refund
      const zeroRes = await adminOrderPUT(
        makeJsonReq({ action: 'issue_refund', refundAmount: 0 }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(zeroRes.status).toBe(400);
      expect(mockPaymentProvider.refund).not.toHaveBeenCalled();

      // Gateway error marks PENDING refund as FAILED and returns 502
      mockPrisma.refund.create.mockResolvedValueOnce({ id: 'ref_1', status: 'PENDING' });
      mockPaymentProvider.refund.mockRejectedValueOnce(new Error('Razorpay 500'));

      const failRes = await adminOrderPUT(
        makeJsonReq({ action: 'issue_refund', refundAmount: 50000 }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(failRes.status).toBe(502);
      expect(mockPrisma.refund.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'PENDING', amount: 50000 }),
        })
      );
      expect(mockPrisma.refund.update).toHaveBeenCalledWith({
        where: { id: 'ref_1' },
        data: { status: 'FAILED' },
      });

      // Successful partial refund updates PENDING -> SUCCESS and sets PARTIALLY_REFUNDED
      mockPrisma.refund.create.mockResolvedValueOnce({ id: 'ref_2', status: 'PENDING' });
      mockPaymentProvider.refund.mockResolvedValueOnce({
        success: true,
        refundId: 'rfnd_ok_1',
        amount: 40000,
        status: 'processed',
      });
      mockPrisma.refund.findMany.mockResolvedValueOnce([{ amount: 40000 }]);

      const okRes = await adminOrderPUT(
        makeJsonReq({ action: 'issue_refund', refundAmount: 40000 }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(okRes.status).toBe(200);
      expect(mockPrisma.refund.update).toHaveBeenCalledWith({
        where: { id: 'ref_2' },
        data: { status: 'SUCCESS', providerRefundId: 'rfnd_ok_1' },
      });
      expect(mockPrisma.order.update).toHaveBeenLastCalledWith({
        where: { id: 'ord_1' },
        data: { paymentStatus: 'PARTIALLY_REFUNDED' },
      });
    });

    it('rejects unauthenticated admin order requests (401), restores stock on CANCELLED, and blocks transitions out of CANCELLED (400)', async () => {
      mockRequireAdminSession.mockResolvedValueOnce(null);
      const unauthRes = await adminOrderPUT(
        makeJsonReq({ action: 'update_status', status: 'CONFIRMED' }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(unauthRes.status).toBe(401);

      // CANCELLED happy path aggregates items by variantId and restores stock
      mockRequireAdminSession.mockResolvedValue({ user: { id: 'adm_1', email: 'admin@kc.test' } });
      mockPrisma.order.findUnique
        .mockResolvedValueOnce({
          id: 'ord_1',
          orderNumber: 'ORD-1',
          status: 'PLACED',
          courierName: null,
          trackingNumber: null,
          items: [
            { variantId: 'var_1', quantity: 2 },
            { variantId: 'var_1', quantity: 1 },
            { variantId: 'var_2', quantity: 4 },
          ],
          payments: [],
          refunds: [],
        })
        .mockResolvedValueOnce({ id: 'ord_1', status: 'CANCELLED' });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const cancelOkRes = await adminOrderPUT(
        makeJsonReq({ action: 'update_status', status: 'CANCELLED' }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(cancelOkRes.status).toBe(200);
      expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_1' },
        data: { stock: { increment: 3 } },
      });
      expect(mockPrisma.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_2' },
        data: { stock: { increment: 4 } },
      });

      // Reject transitioning an already-CANCELLED order back to a non-CANCELLED status
      vi.clearAllMocks();
      mockPrisma.$transaction.mockImplementation(
        async (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma)
      );
      mockRequireAdminSession.mockResolvedValue({ user: { id: 'adm_1', email: 'admin@kc.test' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'ORD-1',
        status: 'CANCELLED',
        courierName: null,
        trackingNumber: null,
        items: [],
        payments: [],
        refunds: [],
      });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 0 });

      const uncancelRes = await adminOrderPUT(
        makeJsonReq({ action: 'update_status', status: 'CONFIRMED' }),
        { params: Promise.resolve({ id: 'ord_1' }) }
      );
      expect(uncancelRes.status).toBe(400);
      expect((await uncancelRes.json()).error).toBe(
        'Cancelled orders cannot transition to another status'
      );
      expect(mockPrisma.orderStatusHistory.create).not.toHaveBeenCalled();

      // Happy-path non-CANCELLED status transition (PLACED -> CONFIRMED)
      mockPrisma.order.findUnique
        .mockResolvedValueOnce({
          id: 'ord_2',
          orderNumber: 'ORD-2',
          status: 'PLACED',
          courierName: null,
          trackingNumber: null,
          items: [],
          payments: [],
          refunds: [],
        })
        .mockResolvedValueOnce({ id: 'ord_2', status: 'CONFIRMED' });
      mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });

      const confirmOkRes = await adminOrderPUT(
        makeJsonReq({ action: 'update_status', status: 'CONFIRMED' }),
        { params: Promise.resolve({ id: 'ord_2' }) }
      );
      expect(confirmOkRes.status).toBe(200);
    });

    it('rejects issue_refund for unpaid orders and refunds exceeding maxRefundable (counting PENDING refunds)', async () => {
      mockRequireAdminSession.mockResolvedValue({ user: { id: 'adm_1', email: 'admin@kc.test' } });

      // Unpaid order -> 400
      mockPrisma.order.findUnique.mockResolvedValue({
        id: 'ord_unpaid',
        orderNumber: 'ORD-U',
        status: 'PLACED',
        paymentMethod: 'ONLINE',
        paymentStatus: 'CREATED',
        total: 100000,
        items: [],
        payments: [],
        refunds: [],
      });
      const unpaidRes = await adminOrderPUT(
        makeJsonReq({ action: 'issue_refund', refundAmount: 10000 }),
        { params: Promise.resolve({ id: 'ord_unpaid' }) }
      );
      expect(unpaidRes.status).toBe(400);
      expect(mockPrisma.refund.create).not.toHaveBeenCalled();
      expect(mockPaymentProvider.refund).not.toHaveBeenCalled();

      // Exceeds maxRefundable when PENDING + SUCCESS refunds are counted -> 400
      mockPrisma.order.findUnique.mockResolvedValue({
        id: 'ord_part',
        orderNumber: 'ORD-P',
        status: 'CONFIRMED',
        paymentMethod: 'ONLINE',
        paymentStatus: 'PARTIALLY_REFUNDED',
        total: 100000,
        items: [],
        payments: [{ id: 'pay_1', providerPaymentId: 'rzp_pay_1' }],
        refunds: [
          { id: 'r1', status: 'SUCCESS', amount: 40000 },
          { id: 'r2', status: 'PENDING', amount: 30000 },
        ],
      });
      const exceedRes = await adminOrderPUT(
        makeJsonReq({ action: 'issue_refund', refundAmount: 40000 }),
        { params: Promise.resolve({ id: 'ord_part' }) }
      );
      expect(exceedRes.status).toBe(400);
      expect(mockPrisma.refund.create).not.toHaveBeenCalled();
      expect(mockPaymentProvider.refund).not.toHaveBeenCalled();
    });
  });
});

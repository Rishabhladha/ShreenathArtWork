import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockRateLimit = vi.hoisted(() => ({
  update: vi.fn(),
  findUnique: vi.fn(),
  create: vi.fn(),
  deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
}));

const mockSendMail = vi.hoisted(() => vi.fn().mockResolvedValue({ messageId: 'msg_1' }));
const mockCreateTransport = vi.hoisted(() =>
  vi.fn(() => ({
    sendMail: mockSendMail,
  }))
);

vi.mock('@/lib/prisma', () => ({
  default: {
    rateLimit: mockRateLimit,
  },
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport: mockCreateTransport,
  },
}));

import { checkRateLimit } from '@/lib/rate-limit';
import {
  sendEmailVerificationOtpEmail,
  sendOrderConfirmationEmail,
  sendPasswordResetOtpEmail,
} from '@/lib/email';
import { releaseOrderReservation } from '@/lib/payments/reservation';
import { getDefaultProductPrice } from '@/lib/products';
import {
  couponSchema,
  forgotPasswordSchema,
  orderStatusUpdateSchema,
  resetPasswordSchema,
  siteSettingsSchema,
} from '@/lib/validators';

describe('M1 Foundations', () => {
  describe('checkRateLimit (MongoDB persisted)', () => {
    beforeEach(() => {
      vi.clearAllMocks();
      mockRateLimit.deleteMany.mockResolvedValue({ count: 0 });
    });

    it('creates a new window on cold start', async () => {
      mockRateLimit.update.mockRejectedValueOnce({ code: 'P2025' });
      mockRateLimit.findUnique.mockResolvedValueOnce(null);
      const createdResetAt = new Date(Date.now() + 60_000);
      mockRateLimit.create.mockResolvedValueOnce({
        key: 'contact:1.2.3.4',
        count: 1,
        resetAt: createdResetAt,
      });

      const res = await checkRateLimit('contact:1.2.3.4', 5, 60);

      expect(res).toEqual({
        success: true,
        remaining: 4,
        resetAt: createdResetAt.getTime(),
      });
      expect(mockRateLimit.create).toHaveBeenCalledTimes(1);
    });

    it('atomically increments an active window under the limit', async () => {
      const resetAt = new Date(Date.now() + 60_000);
      mockRateLimit.update.mockResolvedValueOnce({
        key: 'contact:1.2.3.4',
        count: 3,
        resetAt,
      });

      const res = await checkRateLimit('contact:1.2.3.4', 5, 60);

      expect(res).toEqual({
        success: true,
        remaining: 2,
        resetAt: resetAt.getTime(),
      });
      expect(mockRateLimit.findUnique).not.toHaveBeenCalled();
    });

    it('blocks requests when active window count has reached the limit', async () => {
      const resetAt = new Date(Date.now() + 45_000);
      mockRateLimit.update.mockRejectedValueOnce({ code: 'P2025' });
      mockRateLimit.findUnique.mockResolvedValueOnce({
        key: 'contact:1.2.3.4',
        count: 5,
        resetAt,
      });

      const res = await checkRateLimit('contact:1.2.3.4', 5, 60);

      expect(res).toEqual({
        success: false,
        remaining: 0,
        resetAt: resetAt.getTime(),
      });
      expect(mockRateLimit.create).not.toHaveBeenCalled();
    });

    it('resets an expired window atomically', async () => {
      const expiredAt = new Date(Date.now() - 5_000);
      const freshResetAt = new Date(Date.now() + 60_000);
      mockRateLimit.update
        .mockRejectedValueOnce({ code: 'P2025' })
        .mockResolvedValueOnce({
          key: 'contact:1.2.3.4',
          count: 1,
          resetAt: freshResetAt,
        });
      mockRateLimit.findUnique.mockResolvedValueOnce({
        key: 'contact:1.2.3.4',
        count: 5,
        resetAt: expiredAt,
      });

      const res = await checkRateLimit('contact:1.2.3.4', 5, 60);

      expect(res).toEqual({
        success: true,
        remaining: 4,
        resetAt: freshResetAt.getTime(),
      });
    });

    it('retries cleanly when concurrent cold-start create throws P2002', async () => {
      const resetAt = new Date(Date.now() + 60_000);
      mockRateLimit.update
        .mockRejectedValueOnce({ code: 'P2025' })
        .mockResolvedValueOnce({
          key: 'contact:1.2.3.4',
          count: 2,
          resetAt,
        });
      mockRateLimit.findUnique.mockResolvedValueOnce(null);
      mockRateLimit.create.mockRejectedValueOnce({ code: 'P2002' });

      const res = await checkRateLimit('contact:1.2.3.4', 5, 60);

      expect(res).toEqual({
        success: true,
        remaining: 3,
        resetAt: resetAt.getTime(),
      });
    });
  });

  describe('email helper (SMTP env handling)', () => {
    const origUser = process.env.SMTP_USER;
    const origPass = process.env.SMTP_PASS;
    const origFrom = process.env.SMTP_FROM;

    beforeEach(() => {
      vi.clearAllMocks();
    });

    afterEach(() => {
      if (origUser === undefined) delete process.env.SMTP_USER;
      else process.env.SMTP_USER = origUser;

      if (origPass === undefined) delete process.env.SMTP_PASS;
      else process.env.SMTP_PASS = origPass;

      if (origFrom === undefined) delete process.env.SMTP_FROM;
      else process.env.SMTP_FROM = origFrom;
    });

    it('skips sending with console.warn when SMTP_USER or SMTP_PASS is unset', async () => {
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      await sendPasswordResetOtpEmail({ email: 'user@example.com', otp: '123456' });
      await sendEmailVerificationOtpEmail({ email: 'user@example.com', otp: '654321' });
      await sendOrderConfirmationEmail({
        orderNumber: 'ORD-1',
        customerName: 'Asha',
        customerEmail: 'user@example.com',
        items: [{ title: 'Pichwai', size: '12x16', frame: 'Teak', quantity: 1, price: 100000 }],
        total: 100000,
        paymentMethod: 'COD',
        shippingAddress: {
          addressLine1: 'Temple Gate',
          city: 'Nathdwara',
          state: 'RJ',
          postalCode: '313301',
        },
      });

      expect(warnSpy).toHaveBeenCalledTimes(3);
      expect(mockCreateTransport).not.toHaveBeenCalled();
      expect(mockSendMail).not.toHaveBeenCalled();

      warnSpy.mockRestore();
    });

    it('escapes HTML special characters in interpolated email fields', async () => {
      process.env.SMTP_USER = 'gallery@kcartworks.test';
      process.env.SMTP_PASS = 'secret';
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

      await sendOrderConfirmationEmail({
        orderNumber: 'ORD-XSS',
        customerName: '<script>alert(1)</script>',
        customerEmail: 'user@example.com',
        items: [
          {
            title: '<img src=x onerror=alert(1)>',
            size: '12x16',
            frame: 'Teak',
            quantity: 1,
            price: 100000,
          },
        ],
        total: 100000,
        paymentMethod: 'COD',
        shippingAddress: {
          addressLine1: '<a href="https://evil.test">Click</a>',
          city: 'Nathdwara',
          state: 'RJ',
          postalCode: '313301',
        },
      });

      expect(mockSendMail).toHaveBeenCalledTimes(1);
      const html = String(mockSendMail.mock.calls[0][0].html);
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('<img src=x');
      expect(html).not.toContain('<a href="https://evil.test">');
      expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');

      logSpy.mockRestore();
    });

    it('rejects PERCENT coupon discountValue > 100 in couponSchema', () => {
      expect(
        couponSchema.safeParse({
          code: 'SAVE150',
          discountType: 'PERCENT',
          discountValue: 150,
        }).success
      ).toBe(false);
    });
  });

  describe('releaseOrderReservation', () => {
    it('aggregates duplicate variantIds, guards coupon decrement, and deletes couponRedemptions', async () => {
      const tx = {
        productVariant: { update: vi.fn().mockResolvedValue({}) },
        couponRedemption: {
          findMany: vi.fn().mockResolvedValue([]),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        coupon: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      };

      await releaseOrderReservation(tx as never, {
        id: 'ord_1',
        items: [
          { variantId: 'var_1', quantity: 2 },
          { variantId: 'var_1', quantity: 1 },
          { variantId: 'var_2', quantity: 0 },
        ],
        couponRedemptions: [{ couponId: 'coup_1' }],
      });

      expect(tx.productVariant.update).toHaveBeenCalledTimes(1);
      expect(tx.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_1' },
        data: { stock: { increment: 3 } },
      });
      expect(tx.couponRedemption.findMany).not.toHaveBeenCalled();
      expect(tx.coupon.updateMany).toHaveBeenCalledWith({
        where: { id: 'coup_1', usageCount: { gt: 0 } },
        data: { usageCount: { decrement: 1 } },
      });
      expect(tx.couponRedemption.deleteMany).toHaveBeenCalledWith({
        where: { orderId: 'ord_1' },
      });
    });

    it('falls back to querying couponRedemption when not preloaded on order', async () => {
      const tx = {
        productVariant: { update: vi.fn().mockResolvedValue({}) },
        couponRedemption: {
          findMany: vi.fn().mockResolvedValue([{ couponId: 'coup_2' }]),
          deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        coupon: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      };

      await releaseOrderReservation(tx as never, {
        id: 'ord_2',
        items: [{ variantId: 'var_3', quantity: 1 }],
      });

      expect(tx.couponRedemption.findMany).toHaveBeenCalledWith({
        where: { orderId: 'ord_2' },
        select: { couponId: true },
      });
      expect(tx.coupon.updateMany).toHaveBeenCalledWith({
        where: { id: 'coup_2', usageCount: { gt: 0 } },
        data: { usageCount: { decrement: 1 } },
      });
      expect(tx.couponRedemption.deleteMany).toHaveBeenCalledWith({
        where: { orderId: 'ord_2' },
      });
    });
  });

  describe('getDefaultProductPrice', () => {
    it('returns 0 for empty variants, default variant price when set, or minimum price otherwise', () => {
      expect(getDefaultProductPrice([])).toBe(0);
      expect(
        getDefaultProductPrice([
          { price: 50000, isDefault: false },
          { price: 120000, isDefault: true },
          { price: 80000, isDefault: false },
        ])
      ).toBe(120000);
      expect(
        getDefaultProductPrice([
          { price: 90000, isDefault: false },
          { price: 45000 },
          { price: 70000 },
        ])
      ).toBe(45000);
    });
  });

  describe('Zod 4 validators', () => {
    it('validates forgotPasswordSchema and resetPasswordSchema', () => {
      expect(forgotPasswordSchema.safeParse({ email: '  Collector@Example.COM ' }).success).toBe(true);
      expect(
        resetPasswordSchema.safeParse({
          email: 'collector@example.com',
          otp: '123456',
          newPassword: 'strongpassword',
        }).success
      ).toBe(true);
      expect(
        resetPasswordSchema.safeParse({
          email: 'collector@example.com',
          otp: '12ab56',
          newPassword: 'strongpassword',
        }).success
      ).toBe(false);
    });

    it('accepts nullable optional fields in orderStatusUpdateSchema', () => {
      const parsed = orderStatusUpdateSchema.safeParse({
        status: 'SHIPPED',
        note: null,
        courierName: null,
        trackingNumber: 'TRK123',
      });
      expect(parsed.success).toBe(true);
    });

    it('validates siteSettingsSchema and blocks javascript: URLs', () => {
      const valid = siteSettingsSchema.safeParse({
        businessName: 'KC Art',
        address: 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301',
        phone: '9079901405',
        email: 'kcartworks@gmail.com',
        openingHours: 'Mon-Sun 9am-8pm',
        instagramUrl: '',
        facebookUrl: null,
        freeShippingThreshold: 500000,
        standardShippingCharge: 25000,
        gstEnabled: true,
        gstRatePercent: 12,
        codEnabled: true,
        paymentModeDisplay: 'Razorpay Secure',
        announcementBarText: '',
        announcementBarActive: false,
        policyTerms: '',
        policyPrivacy: null,
        policyShipping: 'Shipped in crates.',
      });
      expect(valid.success).toBe(true);

      const xssUrl = siteSettingsSchema.safeParse({
        businessName: 'KC Art',
        address: 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301',
        phone: '9079901405',
        email: 'kcartworks@gmail.com',
        openingHours: 'Mon-Sun 9am-8pm',
        instagramUrl: 'javascript:alert(1)',
        freeShippingThreshold: 500000,
        standardShippingCharge: 25000,
        gstEnabled: true,
        gstRatePercent: 12,
        codEnabled: true,
        paymentModeDisplay: 'Razorpay Secure',
        announcementBarActive: false,
      });
      expect(xssUrl.success).toBe(false);
    });
  });
});

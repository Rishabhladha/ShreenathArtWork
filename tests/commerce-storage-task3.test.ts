import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import crypto from 'crypto';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  siteSettings: { findFirst: vi.fn() },
  productVariant: { findMany: vi.fn(), findUnique: vi.fn(), updateMany: vi.fn() },
  coupon: { findUnique: vi.fn(), updateMany: vi.fn() },
  order: { findMany: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
  payment: { create: vi.fn() },
  orderStatusHistory: { create: vi.fn() },
  address: { findFirst: vi.fn(), count: vi.fn(), create: vi.fn() },
  cartItem: { deleteMany: vi.fn() },
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  account: { findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  emailVerificationOtp: { deleteMany: vi.fn(), create: vi.fn() },
  rateLimit: { update: vi.fn(), findUnique: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockSendOrderConfirmationEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSendEmailVerificationOtpEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockR2Put = vi.hoisted(() => vi.fn());
const mockGetCloudflareContext = vi.hoisted(() => vi.fn());
const mockGetSiteSettings = vi.hoisted(() => vi.fn());

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/email', () => ({
  sendOrderConfirmationEmail: mockSendOrderConfirmationEmail,
  sendEmailVerificationOtpEmail: mockSendEmailVerificationOtpEmail,
}));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@opennextjs/cloudflare', () => ({
  getCloudflareContext: mockGetCloudflareContext,
}));
vi.mock('@/lib/settings', () => ({ getSiteSettings: mockGetSiteSettings }));

import { RealRazorpayProvider } from '@/lib/payments/real-razorpay';
import { uploadImage } from '@/lib/storage';
import { POST as createOrderPOST } from '@/app/api/payments/create-order/route';
import { GET as settingsGET } from '@/app/api/settings/route';
import { PATCH as cartPATCH } from '@/app/api/account/cart/route';
import { POST as registerPOST } from '@/app/api/account/register/route';

const OID_PROD = '507f1f77bcf86cd799439012';
const OID_VAR = '507f1f77bcf86cd799439013';

function makeJsonReq(url: string, body: unknown, method = 'POST') {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Task 3 Commerce, Razorpay, Settings, Register & Storage Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NODE_ENV', 'test');
    vi.stubEnv('PAYMENT_MODE', 'simulated');
    vi.stubEnv('SIMULATED_RAZORPAY_SECRET', 'test_secret_task3');
    mockPrisma.rateLimit.update.mockResolvedValue({
      count: 1,
      resetAt: new Date(Date.now() + 60_000),
    });
    mockPrisma.$transaction.mockImplementation(
      async (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma)
    );
    mockGetServerAuthSession.mockResolvedValue({
      user: { id: 'usr_1', email: 'asha@example.com' },
    });
    mockPrisma.order.findMany.mockResolvedValue([]);
    mockPrisma.cartItem.deleteMany.mockResolvedValue({ count: 0 });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('enriches RealRazorpayProvider.verifyPayment via fetchPayment with timeout and handles offline fallback / failed payment', async () => {
    vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_key');
    vi.stubEnv('RAZORPAY_KEY_SECRET', 'rzp_test_sec');
    const provider = new RealRazorpayProvider();

    const sig = crypto
      .createHmac('sha256', 'rzp_test_sec')
      .update('order_1|pay_1')
      .digest('hex');

    // 1) fetchPayment returns captured with method & fee, and passes AbortSignal
    const fetchCaptured = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'pay_1',
        order_id: 'order_1',
        status: 'captured',
        amount: 50000,
        method: 'upi',
        fee: 1180,
        created_at: 1700000000,
      }),
    });
    vi.stubGlobal('fetch', fetchCaptured);

    const okRes = await provider.verifyPayment({
      orderId: 'order_1',
      paymentId: 'pay_1',
      signature: sig,
    });
    expect(okRes).toEqual({
      isValid: true,
      paymentId: 'pay_1',
      orderId: 'order_1',
      method: 'UPI',
      fee: 1180,
    });
    expect(fetchCaptured.mock.calls[0][1]).toMatchObject({
      signal: expect.any(AbortSignal),
    });

    // 2) fetchPayment returns failed -> isValid false
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: 'pay_1', status: 'failed', method: 'card', amount: 50000, created_at: 1 }),
      })
    );
    const failedRes = await provider.verifyPayment({
      orderId: 'order_1',
      paymentId: 'pay_1',
      signature: sig,
    });
    expect(failedRes.isValid).toBe(false);

    // 3) fetchPayment throws in offline env -> graceful fallback isValid: true, method: 'ONLINE', fee: 0
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));
    const offlineRes = await provider.verifyPayment({
      orderId: 'order_1',
      paymentId: 'pay_1',
      signature: sig,
    });
    expect(offlineRes).toEqual({
      isValid: true,
      paymentId: 'pay_1',
      orderId: 'order_1',
      method: 'ONLINE',
      fee: 0,
    });
  });

  it('handles 100%-discounted zero-total ONLINE orders without gateway call and rejects product/variant mismatch', async () => {
    mockPrisma.siteSettings.findFirst.mockResolvedValue({
      freeShippingThreshold: 0,
      standardShippingCharge: 0,
      gstEnabled: true,
      gstRatePercent: 12,
      codEnabled: true,
    });

    // 1) Mismatched productId vs variant.productId -> 400
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([
      {
        id: 'var_1',
        productId: 'prod_real',
        size: '18x24',
        frame: 'Teak',
        price: 100000,
        stock: 3,
        product: { id: 'prod_real', title: 'Pichwai', status: 'ACTIVE' },
      },
    ]);
    const mismatchRes = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', {
        items: [{ productId: 'prod_other', variantId: 'var_1', quantity: 1 }],
        address: {
          customerName: 'Asha',
          customerEmail: 'asha@example.com',
          customerPhone: '9876543210',
          addressLine1: '12 Temple Road',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
          paymentMethod: 'ONLINE',
        },
      })
    );
    expect(mismatchRes.status).toBe(400);

    // 2) Zero-total ONLINE order -> CONFIRMED/PAID directly with COUPON_100 payment and email
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([
      {
        id: 'var_1',
        productId: 'prod_1',
        size: '18x24',
        frame: 'Teak',
        price: 100000,
        stock: 3,
        product: { id: 'prod_1', title: 'Pichwai', status: 'ACTIVE' },
      },
    ]);
    mockPrisma.coupon.findUnique.mockResolvedValueOnce({
      id: 'coup_100',
      code: 'FREE100',
      discountType: 'PERCENT',
      discountValue: 100,
      minOrderValue: 0,
      maxDiscount: null,
      usageLimit: 10,
      usageCount: 0,
      expiresAt: null,
      isActive: true,
    });
    mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.coupon.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.order.create.mockResolvedValueOnce({
      id: 'ord_free_1',
      orderNumber: `ORD-${new Date().getFullYear()}-FREE1`,
      customerName: 'Asha',
      customerEmail: 'asha@example.com',
      shippingAddress: JSON.stringify({
        addressLine1: '12 Temple Road',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
      }),
      total: 0,
      items: [{ variantId: 'var_1', quantity: 1 }],
      couponRedemptions: [{ couponId: 'coup_100' }],
    });
    mockPrisma.address.findFirst.mockResolvedValueOnce({ id: 'addr_1' });
    mockPrisma.order.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.payment.create.mockResolvedValueOnce({ id: 'pay_free_1' });
    mockPrisma.orderStatusHistory.create.mockResolvedValueOnce({ id: 'hist_free_1' });

    const freeRes = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', {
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
          couponCode: 'FREE100',
        },
      })
    );
    const freeJson = await freeRes.json();
    expect(freeRes.status).toBe(200);
    expect(freeJson.zeroTotalConfirmed).toBe(true);
    expect(freeJson.orderNumber).toMatch(new RegExp(`^ORD-${new Date().getFullYear()}-`));
    expect(mockPrisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        orderId: 'ord_free_1',
        amount: 0,
        status: 'PAID',
        method: 'COUPON_100',
      }),
    });
    expect(mockSendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
  });

  it('returns 503 with no-store on GET /api/settings error and blocks non-ACTIVE products on PATCH /api/account/cart', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockGetSiteSettings.mockRejectedValueOnce(new Error('Mongo down'));
    const settingsRes = await settingsGET();
    expect(settingsRes.status).toBe(503);
    expect(settingsRes.headers.get('Cache-Control')).toBe('no-store');
    errSpy.mockRestore();

    mockPrisma.productVariant.findUnique.mockResolvedValueOnce({
      id: OID_VAR,
      productId: OID_PROD,
      stock: 5,
      product: { status: 'ARCHIVED' },
    });
    const patchRes = await cartPATCH(
      makeJsonReq(
        'http://localhost/api/account/cart',
        { variantId: OID_VAR, quantity: 2 },
        'PATCH'
      )
    );
    expect(patchRes.status).toBe(400);
    expect(mockPrisma.cartItem.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'usr_1', variantId: OID_VAR },
    });
  });

  it('returns 409 for both verified and unverified duplicate accounts on register without overwriting credentials', async () => {
    // 1) Verified account -> 409
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_ver',
      emailVerified: true,
      isActive: true,
    });
    const res409 = await registerPOST(
      makeJsonReq('http://localhost/api/account/register', {
        name: 'Asha',
        email: 'asha@example.com',
        password: 'Password123',
      })
    );
    expect(res409.status).toBe(409);

    // 2) Existing unverified account -> also 409 (never overwrites password or sends OTP)
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_unver',
      emailVerified: false,
      isActive: true,
    });

    const resUnverified409 = await registerPOST(
      makeJsonReq('http://localhost/api/account/register', {
        name: 'Asha Updated',
        email: 'asha@example.com',
        phone: '+91 98765 43210',
        password: 'NewPassword123',
      })
    );
    expect(resUnverified409.status).toBe(409);
    const unverifiedJson = await resUnverified409.json();
    expect(unverifiedJson.error).toContain('already exists');
    expect(mockPrisma.user.update).not.toHaveBeenCalled();
    expect(mockPrisma.account.update).not.toHaveBeenCalled();
    expect(mockSendEmailVerificationOtpEmail).not.toHaveBeenCalled();
  });

  it('validates MIME/extension before R2 upload and fails fast in production without R2_BUCKET binding', async () => {
    mockGetCloudflareContext.mockResolvedValue({
      env: { R2_BUCKET: { put: mockR2Put }, R2_PUBLIC_URL: 'https://media.kcarts.in' },
    });

    // Empty/unsupported MIME rejected BEFORE R2 put()
    const badMimeFile = new File([new Uint8Array([1, 2, 3])], 'evil.jpg', { type: '' });
    await expect(uploadImage(badMimeFile)).rejects.toThrow(/Unsupported image MIME type/);
    expect(mockR2Put).not.toHaveBeenCalled();

    const badExtFile = new File([new Uint8Array([1, 2, 3])], 'evil.svg', { type: 'image/jpeg' });
    await expect(uploadImage(badExtFile)).rejects.toThrow(/Unsupported image format/);
    expect(mockR2Put).not.toHaveBeenCalled();

    // Production without R2_BUCKET binding fails fast
    mockGetCloudflareContext.mockRejectedValue(new Error('No CF context'));
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_LOCAL_UPLOADS', '');
    const validFile = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'art.jpg', {
      type: 'image/jpeg',
    });
    await expect(uploadImage(validFile)).rejects.toThrow(/R2_BUCKET/);
  });
});

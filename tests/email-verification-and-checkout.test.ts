import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import bcrypt from 'bcryptjs';
import { verifySecret } from '@/lib/crypto-password';

const mockSendMail = vi.hoisted(() => vi.fn().mockResolvedValue({ messageId: 'smtp_msg_1' }));
const mockCreateTransport = vi.hoisted(() =>
  vi.fn(() => ({
    sendMail: mockSendMail,
  }))
);

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  account: {
    create: vi.fn(),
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
  },
  order: {
    create: vi.fn(),
  },
  address: {
    findFirst: vi.fn(),
    count: vi.fn(),
    create: vi.fn(),
  },
}));

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockPaymentProvider = vi.hoisted(() => ({
  createOrder: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport: mockCreateTransport,
  },
}));
vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@/lib/payments', () => ({ getPaymentProvider: () => mockPaymentProvider }));

// Intentionally keep @/lib/email and @/lib/paths UNMOCKED
import {
  sendEmailVerificationOtpEmail,
  sendOrderConfirmationEmail,
} from '@/lib/email';
import { PATHS } from '@/lib/paths';
import { POST as registerPOST } from '@/app/api/account/register/route';
import { POST as sendVerifyOtpPOST } from '@/app/api/auth/verify-email/send-otp/route';
import { POST as verifyEmailOtpPOST } from '@/app/api/auth/verify-email/verify-otp/route';
import { POST as createOrderPOST } from '@/app/api/payments/create-order/route';
import { GET as getDefaultAddressGET } from '@/app/api/account/address/route';

function makeJsonReq(url: string, body: unknown, method: 'POST' | 'GET' = 'POST') {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  });
}

describe('Email Verification, SMTP Dispatch & Mandatory Checkout Authentication (Real Handlers)', () => {
  const origSmtpUser = process.env.SMTP_USER;
  const origSmtpPass = process.env.SMTP_PASS;
  const origSmtpFrom = process.env.SMTP_FROM;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SMTP_USER = 'gallery@kcartworks.test';
    process.env.SMTP_PASS = 'app_secret_pass';
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  afterEach(() => {
    if (origSmtpUser === undefined) delete process.env.SMTP_USER;
    else process.env.SMTP_USER = origSmtpUser;

    if (origSmtpPass === undefined) delete process.env.SMTP_PASS;
    else process.env.SMTP_PASS = origSmtpPass;

    if (origSmtpFrom === undefined) delete process.env.SMTP_FROM;
    else process.env.SMTP_FROM = origSmtpFrom;
  });

  it('generates real 6-digit OTP on register, stores bcrypt hash with 10-min expiry, and dispatches via Nodemailer', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.create.mockResolvedValueOnce({
      id: 'usr_reg_1',
      name: 'Radha Patron',
      email: 'patron@example.com',
      role: 'CUSTOMER',
      emailVerified: false,
    });
    mockPrisma.account.create.mockResolvedValueOnce({ id: 'acc_1' });
    mockPrisma.emailVerificationOtp.deleteMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.emailVerificationOtp.create.mockResolvedValueOnce({ id: 'otp_1' });

    const beforeTs = Date.now();
    const res = await registerPOST(
      makeJsonReq('http://localhost/api/account/register', {
        name: 'Radha Patron',
        email: 'Patron@Example.com',
        phone: '9876543210',
        password: 'StrongPassword123',
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.requiresVerification).toBe(true);
    expect(json.email).toBe('patron@example.com');

    // Verify stored OTP record
    const otpCreateArg = mockPrisma.emailVerificationOtp.create.mock.calls[0][0].data;
    expect(otpCreateArg.email).toBe('patron@example.com');
    expect(otpCreateArg.attempts).toBe(0);
    expect(otpCreateArg.used).toBe(false);
    const diffMinutes = (otpCreateArg.expiresAt.getTime() - beforeTs) / (60 * 1000);
    expect(diffMinutes).toBeGreaterThanOrEqual(9.9);
    expect(diffMinutes).toBeLessThanOrEqual(10.1);

    // Extract 6-digit OTP from real email dispatched to mocked nodemailer
    expect(mockSendMail).toHaveBeenCalledTimes(1);
    const mailPayload = mockSendMail.mock.calls[0][0];
    expect(mailPayload.to).toBe('patron@example.com');
    expect(String(mailPayload.subject)).not.toMatch(/\d{6}/);
    const otpMatch = String(mailPayload.text).match(/(\d{6})/);
    expect(otpMatch).not.toBeNull();
    const sentOtp = otpMatch![1];
    expect(sentOtp).toMatch(/^\d{6}$/);
    expect(await verifySecret(sentOtp, otpCreateArg.otpHash)).toBe(true);
    logSpy.mockRestore();
  });

  it('skips SMTP dispatch with console.warn when SMTP credentials are missing', async () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await sendEmailVerificationOtpEmail({ email: 'patron@example.com', otp: '123456' });
    await sendOrderConfirmationEmail({
      orderNumber: 'ORD-2026-WARN',
      customerName: 'Patron',
      customerEmail: 'patron@example.com',
      items: [{ title: 'Pichwai', size: '12x16', frame: 'Teak', quantity: 1, price: 100000 }],
      total: 100000,
      paymentMethod: 'COD',
      shippingAddress: {
        addressLine1: 'Temple Gate',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
      },
    });

    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(mockSendMail).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it('generates correct verifyEmail path with encoded email and callbackUrl', () => {
    expect(PATHS.account.verifyEmail('patron@example.com')).toBe(
      '/account/verify-email?email=patron%40example.com'
    );
    expect(PATHS.account.verifyEmail('patron@example.com', '/checkout')).toBe(
      '/account/verify-email?email=patron%40example.com&callbackUrl=%2Fcheckout'
    );
    expect(PATHS.account.verifyEmail()).toBe('/account/verify-email');
  });

  it('strictly enforces customer auth guard on create-order and creates COD order + default address + confirmation email', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const checkoutPayload = {
      items: [{ productId: 'prod_1', variantId: 'var_1', quantity: 1 }],
      address: {
        customerName: 'Asha Collector',
        customerEmail: 'asha@example.com',
        customerPhone: '9876543210',
        addressLine1: '12 Shreenathji Marg',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
        paymentMethod: 'COD',
      },
    };

    // Unauthenticated (null) -> 401
    mockGetServerAuthSession.mockResolvedValueOnce(null);
    const resGuest = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', checkoutPayload)
    );
    expect(resGuest.status).toBe(401);
    expect((await resGuest.json()).error).toBe(
      'Please sign in or create an account to place an order.'
    );

    // Session without user id -> 401
    mockGetServerAuthSession.mockResolvedValueOnce({ user: {} });
    const resNoId = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', checkoutPayload)
    );
    expect(resNoId.status).toBe(401);

    // COD disabled in SiteSettings -> 400
    mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'usr_collector_42' } });
    mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
      freeShippingThreshold: 500000,
      standardShippingCharge: 25000,
      gstEnabled: true,
      gstRatePercent: 12,
      codEnabled: false,
    });
    const resCodDisabled = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', checkoutPayload)
    );
    expect(resCodDisabled.status).toBe(400);

    // Authenticated COD checkout -> 200, saves first address as default, dispatches real confirmation email
    mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'usr_collector_42' } });
    mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
      freeShippingThreshold: 500000,
      standardShippingCharge: 25000,
      gstEnabled: true,
      gstRatePercent: 12,
      codEnabled: true,
    });
    mockPrisma.productVariant.findMany.mockResolvedValueOnce([
      {
        id: 'var_1',
        productId: 'prod_1',
        size: '18x24',
        frame: 'Gold Frame',
        price: 600000,
        stock: 3,
        product: { id: 'prod_1', title: 'Sharad Purnima Pichwai', status: 'ACTIVE' },
      },
    ]);
    mockPrisma.productVariant.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.order.create.mockResolvedValueOnce({
      id: 'ord_cod_1',
      orderNumber: 'ORD-2026-COD1',
      customerName: 'Asha Collector',
      customerEmail: 'asha@example.com',
      total: 600000,
      items: [{ variantId: 'var_1', quantity: 1 }],
      couponRedemptions: [],
    });
    mockPrisma.address.findFirst.mockResolvedValueOnce(null);
    mockPrisma.address.count.mockResolvedValueOnce(0);
    mockPrisma.address.create.mockResolvedValueOnce({ id: 'addr_new', isDefault: true });

    const resOk = await createOrderPOST(
      makeJsonReq('http://localhost/api/payments/create-order', checkoutPayload)
    );
    const okJson = await resOk.json();

    expect(resOk.status).toBe(200);
    expect(okJson).toMatchObject({
      success: true,
      orderId: 'ord_cod_1',
      orderNumber: 'ORD-2026-COD1',
      paymentMethod: 'COD',
    });
    expect(mockPrisma.address.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'usr_collector_42',
        isDefault: true,
        postalCode: '313301',
      }),
    });
    expect(mockSendMail).toHaveBeenCalledTimes(1);
    expect(mockSendMail.mock.calls[0][0].subject).toContain('ORD-2026-COD1');
    logSpy.mockRestore();
  });

  it('enforces auth and default address ordering on GET /api/account/address', async () => {
    mockGetServerAuthSession.mockResolvedValueOnce(null);
    const res401 = await getDefaultAddressGET();
    expect(res401.status).toBe(401);

    mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'usr_1' } });
    const savedAddress = {
      id: 'addr_1',
      name: 'Asha',
      phone: '9876543210',
      addressLine1: '12 Temple Road',
      addressLine2: null,
      landmark: null,
      city: 'Nathdwara',
      state: 'Rajasthan',
      postalCode: '313301',
      isDefault: true,
    };
    mockPrisma.address.findFirst.mockResolvedValueOnce(savedAddress);

    const res200 = await getDefaultAddressGET();
    const json200 = await res200.json();
    expect(res200.status).toBe(200);
    expect(json200).toEqual({ address: savedAddress });
    expect(mockPrisma.address.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'usr_1' },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      })
    );

    mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'usr_2' } });
    mockPrisma.address.findFirst.mockResolvedValueOnce(null);
    const resNull = await getDefaultAddressGET();
    expect(await resNull.json()).toEqual({ address: null });
  });

  it('enforces email verification OTP send/verify flow, lockouts, replay guard, and sets user.emailVerified = true', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    // 1) send-otp rate limit -> 429
    mockCheckRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const res429 = await sendVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: 'user@example.com' })
    );
    expect(res429.status).toBe(429);

    // 2) send-otp unknown user and inactive user both return generic 200 without dispatching email (anti-enumeration)
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    expect(
      (
        await sendVerifyOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: 'none@example.com' })
        )
      ).status
    ).toBe(200);

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_inact',
      name: 'Disabled',
      email: 'disabled@example.com',
      emailVerified: false,
      isActive: false,
    });
    expect(
      (
        await sendVerifyOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: 'disabled@example.com' })
        )
      ).status
    ).toBe(200);
    expect(mockSendMail).not.toHaveBeenCalled();

    // 3) send-otp active user -> 200 and dispatches real 6-digit OTP
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_act',
      name: 'Patron',
      email: 'patron@example.com',
      emailVerified: false,
      isActive: true,
    });
    mockPrisma.emailVerificationOtp.deleteMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.emailVerificationOtp.create.mockResolvedValueOnce({ id: 'eotp_1' });

    const resSend = await sendVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: '  Patron@Example.com ' })
    );
    expect(resSend.status).toBe(200);
    const createdHash = mockPrisma.emailVerificationOtp.create.mock.calls[0][0].data.otpHash;
    expect(String(mockSendMail.mock.calls[0][0].subject)).not.toMatch(/\d{6}/);
    const dispatchedOtp = String(mockSendMail.mock.calls[0][0].text).match(/(\d{6})/)![1];

    // 4) verify-otp invalid format -> 400
    expect(
      (
        await verifyEmailOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
            email: 'patron@example.com',
            otp: '12ab56',
          })
        )
      ).status
    ).toBe(400);

    // 5) verify-otp missing or expired record -> 400
    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce(null);
    expect(
      (
        await verifyEmailOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
            email: 'patron@example.com',
            otp: dispatchedOtp,
          })
        )
      ).status
    ).toBe(400);

    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: 'eotp_exp',
      email: 'patron@example.com',
      otpHash: createdHash,
      expiresAt: new Date(Date.now() - 1000),
      attempts: 0,
      used: false,
    });
    expect(
      (
        await verifyEmailOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
            email: 'patron@example.com',
            otp: dispatchedOtp,
          })
        )
      ).status
    ).toBe(400);

    // 6) verify-otp lockout at attempts >= 5 -> 429
    const futureExpiry = new Date(Date.now() + 10 * 60_000);
    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: 'eotp_lock',
      email: 'patron@example.com',
      otpHash: createdHash,
      expiresAt: futureExpiry,
      attempts: 5,
      used: false,
    });
    mockPrisma.emailVerificationOtp.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.emailVerificationOtp.findUnique.mockResolvedValueOnce({ attempts: 5 });
    expect(
      (
        await verifyEmailOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
            email: 'patron@example.com',
            otp: dispatchedOtp,
          })
        )
      ).status
    ).toBe(429);

    // 7) verify-otp wrong code -> 400 with remaining attempts
    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: 'eotp_1',
      email: 'patron@example.com',
      otpHash: createdHash,
      expiresAt: futureExpiry,
      attempts: 1,
      used: false,
    });
    mockPrisma.emailVerificationOtp.updateMany.mockResolvedValueOnce({ count: 1 });
    const resWrong = await verifyEmailOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
        email: 'patron@example.com',
        otp: dispatchedOtp === '000000' ? '111111' : '000000',
      })
    );
    expect(resWrong.status).toBe(400);
    expect((await resWrong.json()).error).toContain('3 attempts remaining');

    // 8) verify-otp concurrent replay guard (usedClaim.count === 0) -> 400
    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: 'eotp_1',
      email: 'patron@example.com',
      otpHash: createdHash,
      expiresAt: futureExpiry,
      attempts: 2,
      used: false,
    });
    mockPrisma.emailVerificationOtp.updateMany
      .mockResolvedValueOnce({ count: 1 }) // attemptClaim
      .mockResolvedValueOnce({ count: 0 }); // usedClaim lost
    const resReplay = await verifyEmailOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
        email: 'patron@example.com',
        otp: dispatchedOtp,
      })
    );
    expect(resReplay.status).toBe(400);
    expect(mockPrisma.user.update).not.toHaveBeenCalled();

    // 9) verify-otp valid code -> 200, marks used, sets user.emailVerified = true, logs audit & LOGIN activity
    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: 'eotp_1',
      email: 'patron@example.com',
      otpHash: createdHash,
      expiresAt: futureExpiry,
      attempts: 2,
      used: false,
    });
    mockPrisma.emailVerificationOtp.updateMany
      .mockResolvedValueOnce({ count: 1 }) // attemptClaim
      .mockResolvedValueOnce({ count: 1 }); // usedClaim
    mockPrisma.user.update.mockResolvedValueOnce({
      id: 'usr_act',
      email: 'patron@example.com',
      name: 'Patron',
      emailVerified: true,
    });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'aud_1' });

    const resVerified = await verifyEmailOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
        email: 'patron@example.com',
        otp: dispatchedOtp,
      })
    );
    expect(resVerified.status).toBe(200);
    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { email: 'patron@example.com' },
      data: { emailVerified: true },
    });
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'EMAIL_VERIFIED' }),
    });
    expect(mockLogActivityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'LOGIN', userId: 'usr_act' })
    );

    logSpy.mockRestore();
  });

  it('returns 500 and cleans up unsent OTP when SMTP sendMail fails on verify-email/send-otp', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_act',
      name: 'Patron',
      email: 'patron@example.com',
      emailVerified: false,
      isActive: true,
    });
    mockPrisma.emailVerificationOtp.deleteMany.mockResolvedValue({ count: 1 });
    mockPrisma.emailVerificationOtp.create.mockResolvedValueOnce({ id: 'eotp_fail' });
    mockSendMail.mockRejectedValueOnce(new Error('SMTP Auth Failed'));

    const resFail = await sendVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: 'patron@example.com' })
    );

    expect(resFail.status).toBe(500);
    expect(mockPrisma.emailVerificationOtp.deleteMany).toHaveBeenCalledTimes(2);
    errSpy.mockRestore();
  });
});

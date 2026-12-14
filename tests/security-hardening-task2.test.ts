import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { Prisma } from '@prisma/client';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  session: {
    deleteMany: vi.fn(),
  },
  order: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  address: {
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
  },
  coupon: {
    findUnique: vi.fn(),
  },
  contactMessage: {
    create: vi.fn(),
  },
  customOrderRequest: {
    create: vi.fn(),
  },
  newsletterSubscriber: {
    upsert: vi.fn(),
  },
  rateLimit: {
    update: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
}));

const mockGetSession = vi.hoisted(() => vi.fn());
const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockRequireAdminSession = vi.hoisted(() => vi.fn());
const mockLogAuditAction = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockUploadImage = vi.hoisted(() => vi.fn());

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: mockGetSession } },
  getServerAuthSession: mockGetServerAuthSession,
  requireAdminSession: mockRequireAdminSession,
}));
vi.mock('@/lib/audit', () => ({ logAuditAction: mockLogAuditAction }));
vi.mock('@/lib/storage', () => ({ uploadImage: mockUploadImage }));
vi.mock('@/lib/events', () => ({ logActivityEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/lib/email', () => ({ sendOrderConfirmationEmail: vi.fn().mockResolvedValue(undefined) }));

import { getClientIp, checkRateLimit } from '@/lib/rate-limit';
import {
  checkoutAddressSchema,
  checkoutItemsSchema,
  customOrderSchema,
  productSchema,
  registerSchema,
  resetPasswordSchema,
} from '@/lib/validators';
import { proxy } from '@/proxy';
import { POST as couponValidatePOST } from '@/app/api/coupon/validate/route';
import { POST as contactPOST } from '@/app/api/contact/route';
import { POST as customOrderPOST } from '@/app/api/custom-order/route';
import { POST as newsletterPOST } from '@/app/api/newsletter/route';
import { PUT as addressPUT } from '@/app/api/account/address/route';
import { POST as verifyPOST } from '@/app/api/payments/verify/route';
import { POST as failPOST } from '@/app/api/payments/fail/route';
import { PUT as adminCustomerPUT } from '@/app/api/admin/customers/[id]/route';
import { PUT as adminOrderPUT } from '@/app/api/admin/orders/[id]/route';
import { POST as uploadPOST } from '@/app/api/upload/route';

function makeRawReq(url: string, body: string, method = 'POST', headers: Record<string, string> = {}) {
  return new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body,
  });
}

describe('Task 2 Security, Rate-Limit, Validator & Input Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.rateLimit.update.mockResolvedValue({
      count: 1,
      resetAt: new Date(Date.now() + 60_000),
    });
    mockPrisma.$transaction.mockImplementation(
      async (cb: (tx: typeof mockPrisma) => Promise<unknown>) => cb(mockPrisma)
    );
    mockGetServerAuthSession.mockResolvedValue({ user: { id: 'usr_1', email: 'a@b.com' } });
    mockRequireAdminSession.mockResolvedValue({
      user: { id: 'adm_1', email: 'owner@kcartworks.com', role: 'OWNER' },
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('prioritizes trusted proxy IP headers in getClientIp', () => {
    const reqBoth = new Request('http://localhost/api/contact', {
      headers: {
        'x-vercel-forwarded-for': '198.51.100.10, 10.0.0.1',
        'x-real-ip': '203.0.113.5',
        'x-forwarded-for': '1.2.3.4',
      },
    });
    expect(getClientIp(reqBoth)).toBe('198.51.100.10');

    const reqReal = new Request('http://localhost/api/contact', {
      headers: { 'x-real-ip': '203.0.113.5', 'x-forwarded-for': '1.2.3.4' },
    });
    expect(getClientIp(reqReal)).toBe('203.0.113.5');

    const reqFwd = new Request('http://localhost/api/contact', {
      headers: { 'x-forwarded-for': '203.0.113.195, 70.41.3.18' },
    });
    expect(getClientIp(reqFwd)).toBe('203.0.113.195');

    expect(getClientIp(new Request('http://localhost/api/contact'))).toBe('local');
  });

  it('enforces CSP, HSTS in production, headers on early returns, and CSRF Origin checks in proxy', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    // Cross-site POST to /api/account/cart -> 403 with security headers
    const crossSiteReq = new NextRequest('https://kcartworks.com/api/account/cart', {
      method: 'POST',
      headers: {
        host: 'kcartworks.com',
        origin: 'https://evil.example',
        'sec-fetch-site': 'cross-site',
      },
    });
    const csrfRes = await proxy(crossSiteReq);
    expect(csrfRes.status).toBe(403);
    expect(csrfRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(csrfRes.headers.get('Strict-Transport-Security')).toContain('max-age=31536000');
    expect(csrfRes.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");

    // Webhook & Razorpay redirect callback exempt from same-origin check
    const webhookReq = new NextRequest('https://kcartworks.com/api/payments/webhook', {
      method: 'POST',
      headers: {
        host: 'kcartworks.com',
        origin: 'https://api.razorpay.com',
      },
    });
    const webhookRes = await proxy(webhookReq);
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.headers.get('X-Frame-Options')).toBe('DENY');

    const callbackReq = new NextRequest('https://kcartworks.com/api/payments/callback?orderId=ord_1', {
      method: 'POST',
      headers: {
        host: 'kcartworks.com',
        origin: 'https://api.razorpay.com',
        'sec-fetch-site': 'cross-site',
      },
    });
    const callbackRes = await proxy(callbackReq);
    expect(callbackRes.status).toBe(200);

    // Early 401 on /api/admin still carries security headers
    mockGetSession.mockResolvedValueOnce(null);
    const adminApiReq = new NextRequest('https://kcartworks.com/api/admin/orders', {
      method: 'GET',
      headers: { host: 'kcartworks.com' },
    });
    const adminApiRes = await proxy(adminApiReq);
    expect(adminApiRes.status).toBe(401);
    expect(adminApiRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(adminApiRes.headers.get('Content-Security-Policy')).toBeTruthy();
  });

  it('enforces validator bounds, phone/PIN regexes, and safe image URLs', () => {
    expect(
      registerSchema.safeParse({
        name: 'Asha',
        email: 'asha@example.com',
        password: 'a'.repeat(73),
      }).success
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        email: 'asha@example.com',
        otp: '123456',
        newPassword: 'b'.repeat(73),
      }).success
    ).toBe(false);

    expect(
      checkoutAddressSchema.safeParse({
        customerName: 'Asha',
        customerEmail: 'asha@example.com',
        customerPhone: 'abcdefghij',
        addressLine1: '12 Temple Road',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: 'abcdef',
        paymentMethod: 'ONLINE',
      }).success
    ).toBe(false);

    const parsedAddr = checkoutAddressSchema.parse({
      customerName: '  Asha Devi ',
      customerEmail: 'asha@example.com',
      customerPhone: '+91 98765-43210',
      addressLine1: ' 12 Temple Road ',
      city: 'Nathdwara',
      state: 'Rajasthan',
      postalCode: '313301',
      paymentMethod: 'ONLINE',
      couponCode: ' art10 ',
    });
    expect(parsedAddr.customerPhone).toBe('9876543210');
    expect(parsedAddr.couponCode).toBe('ART10');

    const tooManyItems = Array.from({ length: 51 }, (_, i) => ({
      productId: `p_${i}`,
      variantId: `v_${i}`,
      quantity: 1,
    }));
    expect(checkoutItemsSchema.safeParse(tooManyItems).success).toBe(false);

    expect(
      customOrderSchema.safeParse({
        name: 'Patron',
        email: 'p@example.com',
        phone: '9876543210',
        description: 'Custom Pichwai painting request for home temple',
        referenceImageUrl: 'javascript:alert(1)',
      }).success
    ).toBe(false);

    expect(
      productSchema.safeParse({
        title: 'Artwork',
        slug: 'artwork',
        description: 'Traditional artwork description',
        categoryId: 'cat_1',
        medium: 'Mineral',
        dimensions: '12x16',
        status: 'ACTIVE',
        images: [{ url: 'javascript:alert(1)', altText: 'x', displayOrder: 0, isPrimary: true }],
        variants: [{ size: '12x16', frame: 'Teak', price: 10000, sku: 'SKU-1', stock: 1 }],
      }).success
    ).toBe(false);
  });

  it('returns 400 on malformed JSON across public and account endpoints', async () => {
    expect((await couponValidatePOST(makeRawReq('http://localhost/api/coupon/validate', '{bad'))).status).toBe(400);
    expect((await contactPOST(makeRawReq('http://localhost/api/contact', '{bad'))).status).toBe(400);
    expect((await customOrderPOST(makeRawReq('http://localhost/api/custom-order', '{bad'))).status).toBe(400);
    expect((await newsletterPOST(makeRawReq('http://localhost/api/newsletter', '{bad'))).status).toBe(400);
    expect((await addressPUT(makeRawReq('http://localhost/api/account/address', '{bad', 'PUT'))).status).toBe(400);
  });

  it('returns 400 on Prisma P2023 malformed ObjectId across payment and admin endpoints', async () => {
    const p2023 = new Prisma.PrismaClientKnownRequestError('Malformed ObjectID', {
      code: 'P2023',
      clientVersion: '6.19.3',
    });

    mockPrisma.order.findUnique.mockRejectedValueOnce(p2023);
    const verifyRes = await verifyPOST(
      makeRawReq(
        'http://localhost/api/payments/verify',
        JSON.stringify({
          orderId: 'bad-id',
          providerOrderId: 'rzp_1',
          paymentId: 'pay_1',
          signature: 'sig_1',
        })
      )
    );
    expect(verifyRes.status).toBe(400);

    mockPrisma.order.findUnique.mockRejectedValueOnce(p2023);
    const failRes = await failPOST(
      makeRawReq('http://localhost/api/payments/fail', JSON.stringify({ orderId: 'bad-id' }))
    );
    expect(failRes.status).toBe(400);

    mockPrisma.user.findUnique.mockRejectedValueOnce(p2023);
    const custRes = await adminCustomerPUT(
      makeRawReq('http://localhost/api/admin/customers/bad-id', JSON.stringify({ isActive: false }), 'PUT'),
      { params: Promise.resolve({ id: 'bad-id' }) }
    );
    expect(custRes.status).toBe(400);

    mockPrisma.order.findUnique.mockRejectedValueOnce(p2023);
    const ordRes = await adminOrderPUT(
      makeRawReq('http://localhost/api/admin/orders/bad-id', JSON.stringify({ action: 'save_notes', internalNotes: 'hi' }), 'PUT'),
      { params: Promise.resolve({ id: 'bad-id' }) }
    );
    expect(ordRes.status).toBe(400);
  });

  it('hardens admin save_notes (length cap + audit), customer update select, and upload guard + rate limit', async () => {
    mockPrisma.order.findUnique.mockResolvedValueOnce({
      id: 'ord_1',
      orderNumber: 'ORD-1',
      items: [],
      payments: [],
      refunds: [],
    });
    const tooLongNotes = await adminOrderPUT(
      makeRawReq(
        'http://localhost/api/admin/orders/ord_1',
        JSON.stringify({ action: 'save_notes', internalNotes: 'x'.repeat(2001) }),
        'PUT'
      ),
      { params: Promise.resolve({ id: 'ord_1' }) }
    );
    expect(tooLongNotes.status).toBe(400);

    mockPrisma.order.findUnique.mockResolvedValueOnce({
      id: 'ord_1',
      orderNumber: 'ORD-1',
      items: [],
      payments: [],
      refunds: [],
    });
    mockPrisma.order.update.mockResolvedValueOnce({ id: 'ord_1', internalNotes: 'Pack carefully' });
    const okNotes = await adminOrderPUT(
      makeRawReq(
        'http://localhost/api/admin/orders/ord_1',
        JSON.stringify({ action: 'save_notes', internalNotes: '  Pack carefully  ' }),
        'PUT'
      ),
      { params: Promise.resolve({ id: 'ord_1' }) }
    );
    expect(okNotes.status).toBe(200);
    expect(mockLogAuditAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UPDATE_ORDER_NOTES', entityId: 'ord_1' })
    );

    // Non-File FormData field -> 400; rate limit exceeded -> 429
    const fd = new FormData();
    fd.append('file', 'not-a-file');
    const nonFileRes = await uploadPOST(new Request('http://localhost/api/upload', { method: 'POST', body: fd }));
    expect(nonFileRes.status).toBe(400);

    const p2025 = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: '6.19.3',
    });
    mockPrisma.rateLimit.update.mockRejectedValue(p2025);
    mockPrisma.rateLimit.findUnique.mockResolvedValue({
      count: 30,
      resetAt: new Date(Date.now() + 30_000),
    });
    const rateCheck = await checkRateLimit('admin-upload:adm_1', 30, 60);
    expect(rateCheck.success).toBe(false);
    const limitedUploadRes = await uploadPOST(new Request('http://localhost/api/upload', { method: 'POST', body: fd }));
    expect(limitedUploadRes.status).toBe(429);
  });
});

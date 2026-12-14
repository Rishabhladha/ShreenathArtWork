import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const mockSendMail = vi.hoisted(() => vi.fn().mockResolvedValue({ messageId: 'msg_1' }));
const mockCreateTransport = vi.hoisted(() =>
  vi.fn(() => ({
    sendMail: mockSendMail,
  }))
);
const mockPrisma = vi.hoisted(() => ({
  siteSettings: {
    findFirst: vi.fn(),
  },
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport: mockCreateTransport,
  },
}));
vi.mock('@/lib/prisma', () => ({
  default: mockPrisma,
}));

import { GET as healthGET } from '@/app/api/health/route';
import {
  sendOrderConfirmationEmail,
  sendPasswordResetOtpEmail,
  sendEmailVerificationOtpEmail,
} from '@/lib/email';
import { trackActivity } from '@/lib/telemetry';

describe('Task 4 Infrastructure, Healthcheck, Email, Seed & Config Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns 200 with Cache-Control: no-store on healthy DB and 503 when DB is unreachable in /api/health', async () => {
    mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({ id: 'set_1' });
    const okRes = await healthGET();
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Cache-Control')).toBe('no-store');
    expect(await okRes.json()).toEqual({ status: 'ok', database: 'ok' });

    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockPrisma.siteSettings.findFirst.mockRejectedValueOnce(new Error('Mongo timeout'));
    const failRes = await healthGET();
    expect(failRes.status).toBe(503);
    expect(failRes.headers.get('Cache-Control')).toBe('no-store');
    expect(await failRes.json()).toEqual({ status: 'error', database: 'unreachable' });
    errSpy.mockRestore();
  });

  it('forbids onboarding@resend.dev fallback in production, sets fetch timeout, omits OTPs from subjects, and reads SiteSettings contact info', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});

    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('SMTP_USER', '');
    vi.stubEnv('SMTP_PASS', '');
    vi.stubEnv('SMTP_FROM', '');
    vi.stubEnv('EMAIL_FROM', '');
    vi.stubEnv('RESEND_API_KEY', 're_prod_123');

    await expect(
      sendPasswordResetOtpEmail({ email: 'patron@example.com', otp: '987654' })
    ).rejects.toThrow(/SMTP_FROM or EMAIL_FROM/);

    // With verified domain sender, Resend fetch includes AbortSignal timeout and subject omits OTP
    vi.stubEnv('SMTP_FROM', 'KC Art <orders@kcartworks.com>');
    const mockFetch = vi.fn().mockResolvedValue({ ok: true, text: async () => '' });
    vi.stubGlobal('fetch', mockFetch);
    mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
      businessName: 'KC Art Studio',
      address: 'Temple Road, Nathdwara',
      phone: '9988776655',
    });

    await sendEmailVerificationOtpEmail({ email: 'patron@example.com', otp: '456123' });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const fetchOpts = mockFetch.mock.calls[0][1] as RequestInit;
    expect(fetchOpts.signal).toBeInstanceOf(AbortSignal);
    const payload = JSON.parse(String(fetchOpts.body));
    expect(payload.from).toBe('KC Art <orders@kcartworks.com>');
    expect(payload.subject).not.toContain('456123');
    expect(payload.text).toContain('456123');
    expect(payload.text).toContain('+91 9988776655');

    // SMTP order confirmation uses clean CSS (no pb-2; typo)
    vi.stubEnv('SMTP_USER', 'orders@kcartworks.com');
    vi.stubEnv('SMTP_PASS', 'secret_pass');
    mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);
    await sendOrderConfirmationEmail({
      orderNumber: 'ORD-2026-999',
      customerName: 'Asha',
      customerEmail: 'asha@example.com',
      items: [{ title: 'Pichwai', size: '24x36', frame: 'Teak', quantity: 1, price: 150000 }],
      total: 150000,
      paymentMethod: 'ONLINE',
      shippingAddress: {
        addressLine1: '10 Temple Gate',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313301',
      },
    });
    const orderHtml = String(mockSendMail.mock.calls[0][0].html);
    expect(orderHtml).not.toContain('pb-2;');
    expect(orderHtml).toContain('padding-bottom: 8px;');

    errSpy.mockRestore();
    logSpy.mockRestore();
  });

  it('uses crypto.randomUUID for telemetry sessionId without Math.random', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {});
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    const mockFetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', mockFetch);

    trackActivity('PRODUCT_VIEW', { slug: 'kamal-talai' });
    const sessionId = store.get('art_session_id');
    expect(sessionId).toMatch(/^sess_[0-9a-f-]{36}$/i);
  });

  it('verifies .env.example, .gitignore, bun.lock removal, seed guards, schema indexes, next.config, eslint, and CI workflow', () => {
    const root = process.cwd();
    expect(fs.existsSync(path.join(root, '.env.example'))).toBe(true);
    expect(fs.existsSync(path.join(root, 'bun.lock'))).toBe(false);
    expect(fs.existsSync(path.join(root, '.github/workflows/ci.yml'))).toBe(true);

    const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf8');
    expect(gitignore).toContain('!.env.example');

    const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
    for (const key of [
      'DATABASE_URL',
      'BETTER_AUTH_SECRET',
      'BETTER_AUTH_URL',
      'NEXT_PUBLIC_SITE_URL',
      'PAYMENT_MODE',
      'RAZORPAY_KEY_ID',
      'RAZORPAY_KEY_SECRET',
      'RAZORPAY_WEBHOOK_SECRET',
      'BLOB_READ_WRITE_TOKEN',
      'RESEND_API_KEY',
      'SMTP_HOST',
      'SMTP_PORT',
      'SMTP_SECURE',
      'SMTP_USER',
      'SMTP_PASS',
      'SMTP_FROM',
      'EMAIL_FROM',
      'ADMIN_EMAIL',
      'ADMIN_PASSWORD',
      'ORDER_RESERVATION_TTL_MINUTES',
      'ALLOW_SIMULATED_PAYMENTS',
    ]) {
      expect(envExample).toContain(`${key}=`);
    }

    const seedSrc = fs.readFileSync(path.join(root, 'prisma/seed.ts'), 'utf8');
    expect(seedSrc).toContain('ALLOW_PROD_SEED');
    expect(seedSrc).toContain('SEED_RESET_SETTINGS');
    expect(seedSrc).toContain('SEED_DEMO_DATA');
    expect(seedSrc).not.toContain('await prisma.account.update');

    const prismaSrc = fs.readFileSync(path.join(root, 'src/lib/prisma.ts'), 'utf8');
    expect(prismaSrc).toContain('globalForPrisma.prisma = prisma;');
    expect(prismaSrc).not.toContain("if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma");

    const nextCfg = fs.readFileSync(path.join(root, 'next.config.ts'), 'utf8');
    expect(nextCfg).toContain('dynamic: 0');
    expect(nextCfg).not.toContain('agentUpgrade');

    const eslintCfg = fs.readFileSync(path.join(root, 'eslint.config.mjs'), 'utf8');
    expect(eslintCfg).toContain('"coverage/**"');
    expect(eslintCfg).toContain('".vitest/**"');

    const schemaSrc = fs.readFileSync(path.join(root, 'prisma/schema.prisma'), 'utf8');
    expect(schemaSrc).toContain('@@index([expiresAt])');
    expect(schemaSrc).toContain('@@index([userId, providerId])');
    expect(schemaSrc).toContain('@@index([variantId])');
  });
});

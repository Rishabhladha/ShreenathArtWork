import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
    update: vi.fn(),
  },
  account: {
    findFirst: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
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
}));

const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockSendPasswordResetOtpEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockSendEmailVerificationOtpEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockRequireAdminSession = vi.hoisted(() => vi.fn());

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/email', () => ({
  sendPasswordResetOtpEmail: mockSendPasswordResetOtpEmail,
  sendEmailVerificationOtpEmail: mockSendEmailVerificationOtpEmail,
}));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));
vi.mock('@/lib/auth', () => ({ requireAdminSession: mockRequireAdminSession }));
vi.mock('next/navigation', () => ({
  usePathname: () => '/admin',
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/lib/auth-client', () => ({
  useSession: () => ({ data: null }),
  signOut: vi.fn(),
}));

import { POST as resetSendOtpPOST } from '@/app/api/auth/reset-password/send-otp/route';
import { POST as resetVerifyOtpPOST } from '@/app/api/auth/reset-password/verify-otp/route';
import { POST as resetPasswordPOST } from '@/app/api/auth/reset-password/reset/route';
import { POST as verifyEmailSendOtpPOST } from '@/app/api/auth/verify-email/send-otp/route';
import { POST as verifyEmailOtpPOST } from '@/app/api/auth/verify-email/verify-otp/route';
import AdminLayout from '@/app/admin/layout';

function makeJsonReq(url: string, body: unknown) {
  return new Request(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-real-ip': '203.0.113.5',
    },
    body: JSON.stringify(body),
  });
}

describe('Task 1 Auth, OTP Rate Limiting, Inactive User & Admin Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  it('enforces IP and per-email rate limits on reset-password/verify-otp, reset-password/reset, and verify-email/verify-otp', async () => {
    // IP rate limit hit on verify-otp -> 429
    mockCheckRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    expect(
      (
        await resetVerifyOtpPOST(
          makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
            email: 'patron@example.com',
            otp: '123456',
          })
        )
      ).status
    ).toBe(429);

    // Email rate limit hit on reset-password/verify-otp -> 429
    mockCheckRateLimit
      .mockResolvedValueOnce({ success: true, remaining: 10, resetAt: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    expect(
      (
        await resetVerifyOtpPOST(
          makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
            email: 'patron@example.com',
            otp: '123456',
          })
        )
      ).status
    ).toBe(429);

    // Email rate limit hit on reset-password/reset -> 429
    mockCheckRateLimit
      .mockResolvedValueOnce({ success: true, remaining: 10, resetAt: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    expect(
      (
        await resetPasswordPOST(
          makeJsonReq('http://localhost/api/auth/reset-password/reset', {
            email: 'patron@example.com',
            otp: '123456',
            newPassword: 'StrongPassword123',
          })
        )
      ).status
    ).toBe(429);

    // Email rate limit hit on verify-email/verify-otp -> 429
    mockCheckRateLimit
      .mockResolvedValueOnce({ success: true, remaining: 10, resetAt: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    expect(
      (
        await verifyEmailOtpPOST(
          makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
            email: 'patron@example.com',
            otp: '123456',
          })
        )
      ).status
    ).toBe(429);
  });

  it('validates email format with Zod and enforces per-email rate limit on verify-email/send-otp and reset-password/send-otp', async () => {
    const invalidRes = await verifyEmailSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: 'not-an-email' })
    );
    expect(invalidRes.status).toBe(400);
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();

    // Per-email cooldown hit on verify-email/send-otp
    mockCheckRateLimit
      .mockResolvedValueOnce({ success: true, remaining: 9, resetAt: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const emailLimitRes = await verifyEmailSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/send-otp', { email: 'patron@example.com' })
    );
    expect(emailLimitRes.status).toBe(429);

    // Per-email cooldown hit on reset-password/send-otp
    mockCheckRateLimit
      .mockResolvedValueOnce({ success: true, remaining: 9, resetAt: Date.now() + 60_000 })
      .mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const resetEmailLimitRes = await resetSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/send-otp', { email: 'patron@example.com' })
    );
    expect(resetEmailLimitRes.status).toBe(429);
  });

  it('blocks inactive users (403) on reset-password/reset and verify-email/verify-otp without mutating records', async () => {
    const otpHash = await bcrypt.hash('123456', 10);
    const futureExpiry = new Date(Date.now() + 10 * 60_000);

    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_inact',
      email: 'disabled@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 0,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u_disabled', isActive: false });

    const resetRes = await resetPasswordPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/reset', {
        email: 'disabled@example.com',
        otp: '123456',
        newPassword: 'NewStrongPassword123',
      })
    );
    expect(resetRes.status).toBe(403);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();

    mockPrisma.emailVerificationOtp.findFirst.mockResolvedValueOnce({
      id: 'eotp_inact',
      email: 'disabled@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 0,
      used: false,
    });
    mockPrisma.emailVerificationOtp.updateMany.mockResolvedValueOnce({ count: 1 });
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'u_disabled', isActive: false });

    const verifyRes = await verifyEmailOtpPOST(
      makeJsonReq('http://localhost/api/auth/verify-email/verify-otp', {
        email: 'disabled@example.com',
        otp: '123456',
      })
    );
    expect(verifyRes.status).toBe(403);
    expect(mockPrisma.user.update).not.toHaveBeenCalled();
  });

  it('uses requireAdminSession in AdminLayout and guards isActive !== false in AdminLoginPage', async () => {
    mockRequireAdminSession.mockResolvedValueOnce(null);
    const unauthElement = await AdminLayout({
      children: React.createElement('div', null, 'LoginOnly'),
    });
    const unauthHtml = renderToStaticMarkup(unauthElement);
    expect(unauthHtml).toContain('LoginOnly');
    expect(unauthHtml).not.toContain('AdminHeader');

    mockRequireAdminSession.mockResolvedValueOnce({
      user: { id: 'adm_1', name: 'Curator', email: 'owner@kcartworks.com', role: 'OWNER', isActive: true },
      session: { id: 'sess_1' },
    });
    const authElement = await AdminLayout({
      children: React.createElement('div', null, 'AdminDashboardContent'),
    });
    const authHtml = renderToStaticMarkup(authElement);
    expect(authHtml).toContain('AdminDashboardContent');
    expect(authHtml).toContain('owner@kcartworks.com');

    const adminLoginSource = fs.readFileSync(
      path.join(process.cwd(), 'src/app/admin/login/page.tsx'),
      'utf8'
    );
    expect(adminLoginSource).toContain('session.user.isActive !== false');
    expect(adminLoginSource).toContain("role !== 'OWNER' && role !== 'STAFF'");

    const registerPageSource = fs.readFileSync(
      path.join(process.cwd(), 'src/app/(shop)/account/register/page.tsx'),
      'utf8'
    );
    expect(registerPageSource).not.toContain('9079901405');
    expect(registerPageSource).toContain('placeholder="9876543210"');
    expect(registerPageSource).toContain('res.status === 409');

    const authSource = fs.readFileSync(path.join(process.cwd(), 'src/lib/auth.ts'), 'utf8');
    expect(authSource).toContain('useSecureCookies: process.env.NODE_ENV === \'production\'');
  });
});

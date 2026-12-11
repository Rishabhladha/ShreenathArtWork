import { describe, it, expect, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock('better-auth/next-js', () => ({
  nextCookies: vi.fn(() => ({ id: 'next-cookies-mock' })),
}));

vi.mock('@/lib/prisma', () => ({
  default: {},
}));

import { auth, normalizeAuthOrigin, resolveTrustedOrigins } from '@/lib/auth';

describe('Direct ID + Password Authentication Configuration', () => {
  it('allows registered users to sign in with email and password without requiring email verification OTP', () => {
    expect(auth.options.emailAndPassword?.enabled).toBe(true);
    expect(auth.options.emailAndPassword?.requireEmailVerification).toBe(false);
  });

  it('does not redirect login flow to email verification OTP page', () => {
    const loginSource = fs.readFileSync(
      path.join(process.cwd(), 'src/app/(shop)/account/login/page.tsx'),
      'utf8'
    );
    expect(loginSource).not.toContain('verify-email/send-otp');
    expect(loginSource).not.toContain('EMAIL_NOT_VERIFIED');
    expect(loginSource).toContain('PATHS.account.forgotPassword');
  });

  it('configures sign-in rate limit to at least 10 requests per minute and per-IP headers', () => {
    expect(auth.options.rateLimit?.window).toBe(60);
    expect(auth.options.rateLimit?.max).toBeGreaterThanOrEqual(10);
    const signInRule = auth.options.rateLimit?.customRules?.['/sign-in/*'];
    expect(signInRule).toEqual({ window: 60, max: 15 });
    expect(auth.options.advanced?.ipAddress?.ipAddressHeaders).toContain('x-forwarded-for');
  });

  it('normalizes BETTER_AUTH_URL origins and resolves trusted www/apex/Vercel origins without trusting arbitrary third-party origins', () => {
    const prevAuthUrl = process.env.BETTER_AUTH_URL;
    const prevVercelUrl = process.env.VERCEL_URL;
    try {
      process.env.BETTER_AUTH_URL = ' "shreenathartwork.com/" ';
      process.env.VERCEL_URL = 'shreenath-preview-123.vercel.app';

      expect(normalizeAuthOrigin(process.env.BETTER_AUTH_URL)).toBe('https://shreenathartwork.com');

      const req = new Request('https://www.shreenathartwork.com/api/auth/sign-in/email', {
        headers: {
          'x-forwarded-host': 'www.shreenathartwork.com',
          'x-forwarded-proto': 'https',
        },
      });
      const trusted = resolveTrustedOrigins(req);

      expect(trusted).toContain('https://shreenathartwork.com');
      expect(trusted).toContain('https://www.shreenathartwork.com');
      expect(trusted).toContain('https://shreenath-preview-123.vercel.app');
      expect(trusted).not.toContain('https://evil.example');
    } finally {
      if (prevAuthUrl === undefined) delete process.env.BETTER_AUTH_URL;
      else process.env.BETTER_AUTH_URL = prevAuthUrl;

      if (prevVercelUrl === undefined) delete process.env.VERCEL_URL;
      else process.env.VERCEL_URL = prevVercelUrl;
    }
  });
});

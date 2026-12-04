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

import { auth } from '@/lib/auth';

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
});

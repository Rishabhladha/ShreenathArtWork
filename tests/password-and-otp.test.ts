import { describe, it, expect, vi, beforeEach } from 'vitest';
import bcrypt from 'bcryptjs';
import { verifySecret } from '@/lib/crypto-password';

const mockPrisma = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: {
    findUnique: vi.fn(),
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
  auditLog: {
    create: vi.fn(),
  },
}));

const mockCheckRateLimit = vi.hoisted(() => vi.fn());
const mockSendPasswordResetOtpEmail = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const mockLogActivityEvent = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mockCheckRateLimit }));
vi.mock('@/lib/email', () => ({ sendPasswordResetOtpEmail: mockSendPasswordResetOtpEmail }));
vi.mock('@/lib/events', () => ({ logActivityEvent: mockLogActivityEvent }));

import { POST as resetSendOtpPOST } from '@/app/api/auth/reset-password/send-otp/route';
import { POST as resetVerifyOtpPOST } from '@/app/api/auth/reset-password/verify-otp/route';
import { POST as resetPasswordPOST } from '@/app/api/auth/reset-password/reset/route';
import { ADMIN_NAV_SECTIONS } from '@/components/admin/adminNavConfig';
import { PATHS } from '@/lib/paths';

function makeJsonReq(url: string, body: unknown) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('Password Visibility, OTP Reset Hardening & Admin Nav Integrity (Real Handlers)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckRateLimit.mockResolvedValue({ success: true, remaining: 4, resetAt: Date.now() + 60_000 });
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => Promise<unknown>) =>
      cb(mockPrisma)
    );
  });

  it('rejects invalid 6-digit numeric OTP formats via real Zod validation on verify-otp and reset', async () => {
    const invalidOtps = ['12345', '1234567', '123a56', ' ', ''];

    for (const otp of invalidOtps) {
      const verifyRes = await resetVerifyOtpPOST(
        makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
          email: 'patron@example.com',
          otp,
        })
      );
      expect(verifyRes.status).toBe(400);

      const resetRes = await resetPasswordPOST(
        makeJsonReq('http://localhost/api/auth/reset-password/reset', {
          email: 'patron@example.com',
          otp,
          newPassword: 'NewStrongPassword123',
        })
      );
      expect(resetRes.status).toBe(400);
    }

    expect(mockPrisma.passwordResetOtp.findFirst).not.toHaveBeenCalled();
  });

  it('rate-limits send-otp (429), returns identical generic 200 without devOtp, and stores bcrypt hash with 10-min expiry', async () => {
    // Rate limit 429
    mockCheckRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, resetAt: Date.now() + 60_000 });
    const res429 = await resetSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/send-otp', { email: 'patron@example.com' })
    );
    expect(res429.status).toBe(429);

    // Missing user -> generic 200, no devOtp, no email
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    const missingRes = await resetSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/send-otp', { email: 'missing@example.com' })
    );
    const missingJson = await missingRes.json();
    expect(missingRes.status).toBe(200);
    expect(missingJson.devOtp).toBeUndefined();

    // Inactive user -> identical generic 200, no devOtp, no email
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_inactive',
      name: 'Disabled',
      email: 'disabled@example.com',
      isActive: false,
    });
    const inactiveRes = await resetSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/send-otp', { email: 'disabled@example.com' })
    );
    const inactiveJson = await inactiveRes.json();
    expect(inactiveRes.status).toBe(200);
    expect(inactiveJson).toEqual(missingJson);
    expect(mockSendPasswordResetOtpEmail).not.toHaveBeenCalled();

    // Active user -> identical generic 200, 10-min expiry, bcrypt hash matches sent OTP
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_active',
      name: 'Active Patron',
      email: 'active@example.com',
      isActive: true,
    });
    mockPrisma.passwordResetOtp.deleteMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.passwordResetOtp.create.mockResolvedValueOnce({ id: 'protp_1' });

    const beforeTs = Date.now();
    const activeRes = await resetSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/send-otp', { email: '  Active@Example.com ' })
    );
    const activeJson = await activeRes.json();
    expect(activeRes.status).toBe(200);
    expect(activeJson).toEqual(missingJson);
    expect(activeJson.devOtp).toBeUndefined();

    const createData = mockPrisma.passwordResetOtp.create.mock.calls[0][0].data;
    const diffMinutes = (createData.expiresAt.getTime() - beforeTs) / (60 * 1000);
    expect(diffMinutes).toBeGreaterThanOrEqual(9.9);
    expect(diffMinutes).toBeLessThanOrEqual(10.1);
    expect(createData.attempts).toBe(0);
    expect(createData.used).toBe(false);

    const dispatchedOtp = mockSendPasswordResetOtpEmail.mock.calls[0][0].otp;
    expect(dispatchedOtp).toMatch(/^\d{6}$/);
    expect(await verifySecret(dispatchedOtp, createData.otpHash)).toBe(true);
  });

  it('rejects expired OTP records on verify-otp and reset', async () => {
    const otpHash = await bcrypt.hash('654321', 10);
    const expiredRecord = {
      id: 'protp_exp',
      email: 'patron@example.com',
      otpHash,
      expiresAt: new Date(Date.now() - 1000),
      attempts: 0,
      used: false,
    };

    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce(expiredRecord);
    const verifyRes = await resetVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
        email: 'patron@example.com',
        otp: '654321',
      })
    );
    expect(verifyRes.status).toBe(400);

    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce(expiredRecord);
    const resetRes = await resetPasswordPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/reset', {
        email: 'patron@example.com',
        otp: '654321',
        newPassword: 'NewStrongPassword123',
      })
    );
    expect(resetRes.status).toBe(400);
    expect(mockPrisma.passwordResetOtp.updateMany).not.toHaveBeenCalled();
  });

  it('enforces atomic 5-attempt lockout (429), releases attempt on valid 5th check, revokes sessions, and blocks replay', async () => {
    const validOtp = '482910';
    const otpHash = await bcrypt.hash(validOtp, 10);
    const futureExpiry = new Date(Date.now() + 10 * 60_000);

    // 1) Wrong OTP claims atomic attempt (attempts: { lt: 5 }) -> 400 with remaining count
    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_1',
      email: 'patron@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 2,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 1 });
    const wrongRes = await resetVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
        email: 'patron@example.com',
        otp: '000000',
      })
    );
    expect(wrongRes.status).toBe(400);
    expect((await wrongRes.json()).error).toContain('2 attempts remaining');
    expect(mockPrisma.passwordResetOtp.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({ id: 'protp_1', used: false, attempts: { lt: 5 } }),
      data: { attempts: { increment: 1 } },
    });

    // 2) Locked record (attempts: 5, attemptClaim.count === 0) -> 429 on both verify-otp and reset
    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_locked',
      email: 'patron@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 5,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.passwordResetOtp.findUnique.mockResolvedValueOnce({ attempts: 5 });

    const verifyLockedRes = await resetVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
        email: 'patron@example.com',
        otp: validOtp,
      })
    );
    expect(verifyLockedRes.status).toBe(429);

    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_locked',
      email: 'patron@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 5,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany.mockResolvedValueOnce({ count: 0 });
    mockPrisma.passwordResetOtp.findUnique.mockResolvedValueOnce({ attempts: 5 });

    const resetLockedRes = await resetPasswordPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/reset', {
        email: 'patron@example.com',
        otp: validOtp,
        newPassword: 'NewStrongPassword123',
      })
    );
    expect(resetLockedRes.status).toBe(429);

    // 3) Valid 5th attempt (attempts: 4) succeeds on verify-otp and decrements attempts back
    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_5th',
      email: 'patron@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 4,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany
      .mockResolvedValueOnce({ count: 1 }) // claim
      .mockResolvedValueOnce({ count: 1 }); // release

    const fifthRes = await resetVerifyOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/verify-otp', {
        email: 'patron@example.com',
        otp: validOtp,
      })
    );
    expect(fifthRes.status).toBe(200);
    expect(mockPrisma.passwordResetOtp.updateMany).toHaveBeenLastCalledWith({
      where: { id: 'protp_5th', attempts: { gt: 0 } },
      data: { attempts: { decrement: 1 } },
    });

    // 4) Happy path reset updates existing credential account, revokes sessions, writes audit & activity
    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_5th',
      email: 'patron@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 4,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany
      .mockResolvedValueOnce({ count: 1 }) // attemptClaim
      .mockResolvedValueOnce({ count: 1 }); // usedClaim inside $transaction
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'usr_patron' });
    mockPrisma.account.findFirst.mockResolvedValueOnce({ id: 'acc_cred_1' });
    mockPrisma.account.update.mockResolvedValueOnce({ id: 'acc_cred_1' });
    mockPrisma.session.deleteMany.mockResolvedValueOnce({ count: 3 });
    mockPrisma.auditLog.create.mockResolvedValueOnce({ id: 'aud_pw_1' });

    const resetOkRes = await resetPasswordPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/reset', {
        email: 'patron@example.com',
        otp: validOtp,
        newPassword: 'BrandNewPassword123',
      })
    );
    expect(resetOkRes.status).toBe(200);
    const updatedPasswordHash = mockPrisma.account.update.mock.calls[0][0].data.password;
    expect(await verifySecret('BrandNewPassword123', updatedPasswordHash)).toBe(true);
    expect(mockPrisma.session.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'usr_patron' },
    });
    expect(mockPrisma.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'PASSWORD_RESET', entity: 'User' }),
    });
    expect(mockLogActivityEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: 'PASSWORD_RESET_SUCCESS', userId: 'usr_patron' })
    );

    // 5) Concurrent replay on reset (usedClaim.count === 0) -> 400 and no session/account mutation
    mockPrisma.passwordResetOtp.findFirst.mockResolvedValueOnce({
      id: 'protp_5th',
      email: 'patron@example.com',
      otpHash,
      expiresAt: futureExpiry,
      attempts: 0,
      used: false,
    });
    mockPrisma.passwordResetOtp.updateMany
      .mockResolvedValueOnce({ count: 1 }) // attemptClaim
      .mockResolvedValueOnce({ count: 0 }); // usedClaim lost race
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: 'usr_patron' });

    const replayRes = await resetPasswordPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/reset', {
        email: 'patron@example.com',
        otp: validOtp,
        newPassword: 'AnotherPassword123',
      })
    );
    expect(replayRes.status).toBe(400);
    expect(mockPrisma.session.deleteMany).toHaveBeenCalledTimes(1);
  });

  it('validates admin backoffice navigation sections integrity', () => {
    expect(ADMIN_NAV_SECTIONS.length).toBeGreaterThanOrEqual(4);

    const allHrefs: string[] = [];

    ADMIN_NAV_SECTIONS.forEach((section) => {
      expect(section.title).toBeTruthy();
      expect(section.items.length).toBeGreaterThan(0);

      section.items.forEach((item) => {
        expect(item.href).toBeTruthy();
        expect(item.href.startsWith('/admin')).toBe(true);
        expect(item.label).toBeTruthy();
        expect(item.icon).toBeDefined();
        allHrefs.push(item.href);
      });
    });

    expect(allHrefs).toContain(PATHS.admin.dashboard);
    expect(allHrefs).toContain(PATHS.admin.products);
    expect(allHrefs).toContain(PATHS.admin.orders);
    expect(allHrefs).toContain(PATHS.admin.auditLog);
    expect(allHrefs).toContain(PATHS.admin.settings);
  });

  it('returns 500 and removes unsent reset OTP when email dispatch fails', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: 'usr_active',
      name: 'Active Patron',
      email: 'active@example.com',
      isActive: true,
    });
    mockPrisma.passwordResetOtp.deleteMany.mockResolvedValue({ count: 1 });
    mockPrisma.passwordResetOtp.create.mockResolvedValueOnce({ id: 'protp_fail' });
    mockSendPasswordResetOtpEmail.mockRejectedValueOnce(new Error('SMTP failure'));

    const res = await resetSendOtpPOST(
      makeJsonReq('http://localhost/api/auth/reset-password/send-otp', { email: 'active@example.com' })
    );

    expect(res.status).toBe(500);
    expect(mockPrisma.passwordResetOtp.deleteMany).toHaveBeenCalledTimes(2);
    expect(mockLogActivityEvent).not.toHaveBeenCalled();
    errSpy.mockRestore();
  });
});

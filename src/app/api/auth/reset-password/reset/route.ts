import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashSecret, verifySecret } from '@/lib/crypto-password';
import { logActivityEvent } from '@/lib/events';
import { checkRateLimit } from '@/lib/rate-limit';
import { resetPasswordSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip')?.split(',')[0].trim() ||
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'local'
  );
}

class OtpAlreadyUsedError extends Error {}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipRateCheck = await checkRateLimit(`reset-password:ip:${ip}`, 10, 60);
    if (!ipRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many password reset attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Email, verification code, and new password are required.' },
        { status: 400 }
      );
    }

    const { email: cleanEmail, otp: cleanOtp, newPassword: password } = parsed.data;

    const emailRateCheck = await checkRateLimit(`reset-password:email:${cleanEmail}`, 5, 60);
    if (!emailRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many password reset attempts. Please try again later.' },
        { status: 429 }
      );
    }

    // Verify OTP record
    const record = await prisma.passwordResetOtp.findFirst({
      where: {
        email: cleanEmail,
        used: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      return NextResponse.json(
        { error: 'No active verification code found for this account. Please request a new code.' },
        { status: 400 }
      );
    }

    if (new Date() > record.expiresAt) {
      return NextResponse.json(
        { error: 'This verification code has expired. Please request a new one.' },
        { status: 400 }
      );
    }

    // Atomically claim one attempt before comparing hash
    const attemptClaim = await prisma.passwordResetOtp.updateMany({
      where: {
        id: record.id,
        used: false,
        attempts: { lt: 5 },
        expiresAt: { gt: new Date() },
      },
      data: { attempts: { increment: 1 } },
    });

    if (attemptClaim.count === 0) {
      const latest = await prisma.passwordResetOtp.findUnique({
        where: { id: record.id },
        select: { attempts: true },
      });
      if (latest && latest.attempts >= 5) {
        return NextResponse.json(
          { error: 'Maximum verification attempts exceeded. Please request a new code.' },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: 'This verification code has expired or is no longer active. Please request a new one.' },
        { status: 400 }
      );
    }

    const isMatch = await verifySecret(cleanOtp, record.otpHash);
    if (!isMatch) {
      return NextResponse.json(
        { error: 'Invalid verification code.' },
        { status: 400 }
      );
    }

    const userRecord = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, isActive: true },
    });

    if (!userRecord) {
      return NextResponse.json(
        { error: 'No account found for this email address.' },
        { status: 404 }
      );
    }

    if (userRecord.isActive === false) {
      return NextResponse.json(
        { error: 'This account has been disabled. Please contact the gallery.' },
        { status: 403 }
      );
    }

    // Hash new password
    const passwordHash = await hashSecret(password);

    // Atomically mark OTP used, update/create credential password, and revoke active sessions
    await prisma.$transaction(async (tx) => {
      const usedClaim = await tx.passwordResetOtp.updateMany({
        where: { id: record.id, used: false },
        data: { used: true },
      });
      if (usedClaim.count === 0) {
        throw new OtpAlreadyUsedError('Verification code has already been used.');
      }

      const existingAccount = await tx.account.findFirst({
        where: { userId: userRecord.id, providerId: 'credential' },
        select: { id: true },
      });

      if (existingAccount) {
        await tx.account.update({
          where: { id: existingAccount.id },
          data: { password: passwordHash },
        });
      } else {
        await tx.account.create({
          data: {
            userId: userRecord.id,
            accountId: userRecord.id,
            providerId: 'credential',
            password: passwordHash,
          },
        });
      }

      await tx.session.deleteMany({
        where: { userId: userRecord.id },
      });

      await tx.auditLog.create({
        data: {
          adminEmail: cleanEmail,
          action: 'PASSWORD_RESET',
          entity: 'User',
          details: JSON.stringify({ method: 'OTP_EMAIL_VERIFIED', email: cleanEmail }),
        },
      });
    });

    await logActivityEvent({
      eventType: 'PASSWORD_RESET_SUCCESS',
      userId: userRecord.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: 'Your password has been successfully updated. You may now sign in.',
    });
  } catch (err: unknown) {
    if (err instanceof OtpAlreadyUsedError) {
      return NextResponse.json(
        { error: 'Verification code has already been used. Please request a new code.' },
        { status: 400 }
      );
    }
    console.error('Failed to reset password:', err);
    return NextResponse.json(
      { error: 'Internal technical error resetting password. Please try again.' },
      { status: 500 }
    );
  }
}

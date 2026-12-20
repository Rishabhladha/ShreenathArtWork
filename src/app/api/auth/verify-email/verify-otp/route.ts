import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { verifySecret } from '@/lib/crypto-password';
import { logActivityEvent } from '@/lib/events';
import { checkRateLimit } from '@/lib/rate-limit';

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

const verifyEmailOtpSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Please provide a valid email address.')),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter a valid 6-digit numeric verification code.'),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipRateCheck = await checkRateLimit(`email-verify-otp:ip:${ip}`, 20, 60);
    if (!ipRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please try again later.' },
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

    const parsed = verifyEmailOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Email and 6-digit verification code are required.' },
        { status: 400 }
      );
    }

    const { email: cleanEmail, otp: cleanOtp } = parsed.data;

    const emailRateCheck = await checkRateLimit(`email-verify-otp:email:${cleanEmail}`, 10, 60);
    if (!emailRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please try again later.' },
        { status: 429 }
      );
    }

    // Retrieve active OTP record
    const record = await prisma.emailVerificationOtp.findFirst({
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
        { error: 'This verification code has expired (valid for 10 minutes). Please request a new code.' },
        { status: 400 }
      );
    }

    // Atomically claim one attempt before comparing hash
    const attemptClaim = await prisma.emailVerificationOtp.updateMany({
      where: {
        id: record.id,
        used: false,
        attempts: { lt: 5 },
        expiresAt: { gt: new Date() },
      },
      data: { attempts: { increment: 1 } },
    });

    if (attemptClaim.count === 0) {
      const latest = await prisma.emailVerificationOtp.findUnique({
        where: { id: record.id },
        select: { attempts: true },
      });
      if (latest && latest.attempts >= 5) {
        return NextResponse.json(
          { error: 'Maximum attempts exceeded. For your security, please request a new verification code.' },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { error: 'This verification code has expired or is no longer active. Please request a new code.' },
        { status: 400 }
      );
    }

    const isValid = await verifySecret(cleanOtp, record.otpHash);
    if (!isValid) {
      const remaining = Math.max(0, 5 - (record.attempts + 1));
      return NextResponse.json(
        {
          error: `Invalid verification code. ${
            remaining > 0 ? `${remaining} attempts remaining.` : 'Please request a new code.'
          }`,
        },
        { status: 400 }
      );
    }

    const userRecord = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, isActive: true },
    });

    if (userRecord === null) {
      return NextResponse.json(
        { error: 'No account found for this email address.' },
        { status: 404 }
      );
    }

    if (userRecord && userRecord.isActive === false) {
      return NextResponse.json(
        { error: 'This account has been disabled. Please contact the gallery.' },
        { status: 403 }
      );
    }

    // Atomically mark OTP as used and update user's emailVerified flag in an interactive transaction
    const user = await prisma.$transaction(async (tx) => {
      const usedClaim = await tx.emailVerificationOtp.updateMany({
        where: { id: record.id, used: false },
        data: { used: true },
      });
      if (usedClaim.count === 0) {
        throw new OtpAlreadyUsedError('Verification code has already been used.');
      }

      const updatedUser = await tx.user.update({
        where: { email: cleanEmail },
        data: { emailVerified: true },
      });

      await tx.auditLog.create({
        data: {
          adminEmail: cleanEmail,
          action: 'EMAIL_VERIFIED',
          entity: 'User',
          details: JSON.stringify({ email: cleanEmail, method: 'OTP_EMAIL_VERIFIED' }),
        },
      });

      return updatedUser;
    });

    await logActivityEvent({
      eventType: 'LOGIN',
      userId: user.id,
      metadata: { action: 'EMAIL_VERIFIED', email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: 'Email address verified successfully. You may now proceed.',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });
  } catch (err: unknown) {
    if (err instanceof OtpAlreadyUsedError) {
      return NextResponse.json(
        { error: 'Verification code has already been used. Please request a new code.' },
        { status: 400 }
      );
    }
    console.error('Failed to verify email OTP:', err);
    return NextResponse.json(
      { error: 'Internal technical error verifying code. Please try again.' },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { hashSecret } from '@/lib/crypto-password';
import { sendPasswordResetOtpEmail } from '@/lib/email';
import { logActivityEvent } from '@/lib/events';
import { checkRateLimit } from '@/lib/rate-limit';
import { forgotPasswordSchema } from '@/lib/validators';

export const dynamic = 'force-dynamic';

const GENERIC_SUCCESS_MESSAGE =
  'If an account with that email exists, a 6-digit verification code has been sent.';

function getClientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip')?.split(',')[0].trim() ||
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    'local'
  );
}

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rateCheck = await checkRateLimit(`reset-otp:ip:${ip}`, 10, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many password reset requests. Please try again later.' },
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

    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please provide a valid email address.' },
        { status: 400 }
      );
    }

    const cleanEmail = parsed.data.email;

    const emailRateCheck = await checkRateLimit(`reset-otp:email:${cleanEmail}`, 5, 60);
    if (!emailRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many password reset requests. Please try again later.' },
        { status: 429 }
      );
    }

    // Check if account exists (always return generic 200 to prevent email enumeration)
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, name: true, email: true, isActive: true },
    });

    if (!user || user.isActive === false) {
      return NextResponse.json({
        success: true,
        message: GENERIC_SUCCESS_MESSAGE,
      });
    }

    // Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await hashSecret(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Clean up previous OTPs for this email
    await prisma.passwordResetOtp.deleteMany({
      where: { email: cleanEmail },
    });

    // Save new OTP
    await prisma.passwordResetOtp.create({
      data: {
        email: cleanEmail,
        otpHash,
        expiresAt,
        attempts: 0,
        used: false,
      },
    });

    // Send email dispatch; clean up unsent OTP if SMTP fails
    try {
      await sendPasswordResetOtpEmail({
        email: cleanEmail,
        otp,
        customerName: user.name || undefined,
      });
    } catch (emailErr) {
      await prisma.passwordResetOtp.deleteMany({
        where: { email: cleanEmail },
      }).catch(() => {});
      throw emailErr;
    }

    await logActivityEvent({
      eventType: 'PASSWORD_RESET_OTP_REQUESTED',
      userId: user.id,
      metadata: { email: cleanEmail },
    });

    return NextResponse.json({
      success: true,
      message: GENERIC_SUCCESS_MESSAGE,
    });
  } catch (err: unknown) {
    console.error('Failed to dispatch password reset OTP:', err);
    const isConfigErr = err instanceof Error && err.name === 'EmailConfigurationError';
    const message = isConfigErr
      ? 'Email service is currently unavailable. Please contact support or try again later.'
      : 'Unable to send verification code email right now. Please try again.';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

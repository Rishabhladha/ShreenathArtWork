import { NextResponse } from 'next/server';
import { z } from 'zod';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { hashSecret } from '@/lib/crypto-password';
import { sendEmailVerificationOtpEmail } from '@/lib/email';
import { checkRateLimit } from '@/lib/rate-limit';

export const dynamic = 'force-dynamic';

const sendEmailOtpSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Please enter a valid email address.')),
});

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
    const rateCheck = await checkRateLimit(`email-otp:ip:${ip}`, 10, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many verification code requests. Please wait a few minutes before trying again.' },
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

    const parsed = sendEmailOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    const cleanEmail = parsed.data.email;

    const emailRateCheck = await checkRateLimit(`email-otp:email:${cleanEmail}`, 5, 60);
    if (!emailRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many verification code requests. Please wait a few minutes before trying again.' },
        { status: 429 }
      );
    }
    const genericMessage =
      'If an active account exists with this email address, a 6-digit verification code has been dispatched.';

    // Verify user exists without leaking account existence or active status
    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, name: true, email: true, emailVerified: true, isActive: true },
    });

    if (!user || user.isActive === false) {
      return NextResponse.json({
        success: true,
        message: genericMessage,
      });
    }

    // Generate cryptographically secure 6-digit OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await hashSecret(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Clean up old verification codes for this email
    await prisma.emailVerificationOtp.deleteMany({
      where: { email: cleanEmail },
    });

    // Save new code
    await prisma.emailVerificationOtp.create({
      data: {
        email: cleanEmail,
        otpHash,
        expiresAt,
        attempts: 0,
        used: false,
      },
    });

    // Send real email via Gmail SMTP; clean up unsent OTP if SMTP fails
    try {
      await sendEmailVerificationOtpEmail({
        email: cleanEmail,
        otp,
        customerName: user.name || undefined,
      });
    } catch (emailErr) {
      await prisma.emailVerificationOtp.deleteMany({
        where: { email: cleanEmail },
      }).catch(() => {});
      throw emailErr;
    }

    return NextResponse.json({
      success: true,
      message: genericMessage,
    });
  } catch (err: unknown) {
    console.error('Failed to send verification OTP:', err);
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

import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { hashSecret } from '@/lib/crypto-password';
import { Prisma } from '@/lib/db-types';
import prisma from '@/lib/prisma';
import { registerSchema } from '@/lib/validators';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveClientIp } from '@/lib/request-ip';
import { logActivityEvent } from '@/lib/events';
import { sendEmailVerificationOtpEmail } from '@/lib/email';

export async function POST(req: Request) {
  try {
    const ip = resolveClientIp(req);
    const rateCheck = await checkRateLimit(`register:${ip}`, 10, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
    const result = registerSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const { name, email, phone, password } = result.data;
    const cleanEmail = email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, emailVerified: true, isActive: true },
    });

    if (existing) {
      if (existing.isActive === false) {
        return NextResponse.json(
          { error: 'This account has been disabled. Please contact the gallery.' },
          { status: 403 }
        );
      }
      return NextResponse.json(
        { error: 'An account with this email address already exists. Please sign in.' },
        { status: 409 }
      );
    }

    const passwordHash = await hashSecret(password);

    // Generate cryptographically secure 6-digit email verification OTP
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = await hashSecret(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    const user = await prisma.$transaction(async (tx) => {
      const targetUser = await tx.user.create({
        data: {
          name,
          email: cleanEmail,
          phone: phone || null,
          role: 'CUSTOMER',
          emailVerified: false,
        },
      });

      await tx.account.create({
        data: {
          userId: targetUser.id,
          accountId: targetUser.id,
          providerId: 'credential',
          password: passwordHash,
        },
      });

      await tx.emailVerificationOtp.deleteMany({
        where: { email: cleanEmail },
      });

      await tx.emailVerificationOtp.create({
        data: {
          email: cleanEmail,
          otpHash,
          expiresAt,
          attempts: 0,
          used: false,
        },
      });

      return targetUser;
    });

    // Dispatch verification email via SMTP; roll back newly created unverified user if email cannot be sent
    try {
      await sendEmailVerificationOtpEmail({
        email: cleanEmail,
        otp,
        customerName: name,
      });
    } catch (emailError) {
      console.error('Failed to send initial verification OTP email during registration:', emailError);
      await prisma.emailVerificationOtp.deleteMany({ where: { email: cleanEmail } }).catch(() => {});
      await prisma.user.delete({ where: { id: user.id } }).catch(() => {});
      return NextResponse.json(
        {
          error:
            emailError instanceof Error && emailError.name === 'EmailConfigurationError'
              ? 'Email verification service is currently unavailable. Please contact support.'
              : 'Unable to send verification code to your email. Please try again.',
        },
        { status: 500 }
      );
    }

    await logActivityEvent({
      eventType: 'SIGNUP',
      userId: user.id,
      metadata: { email: user.email },
    });

    return NextResponse.json({
      success: true,
      requiresVerification: true,
      email: cleanEmail,
      message: 'A 6-digit verification code has been sent to your email.',
    });
  } catch (error) {
    if (
      (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') ||
      (typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002')
    ) {
      return NextResponse.json(
        { error: 'An account with this email address already exists. Please sign in.' },
        { status: 409 }
      );
    }
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: 'Failed to create account. Please try again.' },
      { status: 500 }
    );
  }
}

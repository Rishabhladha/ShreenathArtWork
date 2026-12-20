import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { verifySecret } from '@/lib/crypto-password';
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

const verifyOtpSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Please provide a valid email address.')),
  otp: z.string().trim().regex(/^\d{6}$/, 'Please enter a valid 6-digit numeric verification code.'),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const ipRateCheck = await checkRateLimit(`reset-verify-otp:ip:${ip}`, 20, 60);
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

    const parsed = verifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Email and 6-digit verification code are required.' },
        { status: 400 }
      );
    }

    const { email: cleanEmail, otp: cleanOtp } = parsed.data;

    const emailRateCheck = await checkRateLimit(`reset-verify-otp:email:${cleanEmail}`, 10, 60);
    if (!emailRateCheck.success) {
      return NextResponse.json(
        { error: 'Too many verification attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const record = await prisma.passwordResetOtp.findFirst({
      where: {
        email: cleanEmail,
        used: false,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      return NextResponse.json(
        { error: 'No active verification code found. Please request a new code.' },
        { status: 400 }
      );
    }

    if (new Date() > record.expiresAt) {
      return NextResponse.json(
        { error: 'This verification code has expired (valid for 10 minutes). Please request a new code.' },
        { status: 400 }
      );
    }

    // Atomically claim one attempt before comparing hash to prevent concurrent brute-force races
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
          { error: 'Maximum attempts exceeded. For your security, please request a new code.' },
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
        { error: `Invalid verification code. ${remaining > 0 ? `${remaining} attempts remaining.` : 'Please request a new code.'}` },
        { status: 400 }
      );
    }

    const userRecord = await prisma.user.findUnique({
      where: { email: cleanEmail },
      select: { id: true, isActive: true },
    });

    if (userRecord && userRecord.isActive === false) {
      return NextResponse.json(
        { error: 'This account has been disabled. Please contact the gallery.' },
        { status: 403 }
      );
    }

    // Release claimed attempt on valid code so a valid 5th attempt still passes step 3 (reset)
    await prisma.passwordResetOtp.updateMany({
      where: { id: record.id, attempts: { gt: 0 } },
      data: { attempts: { decrement: 1 } },
    });

    return NextResponse.json({
      success: true,
      message: 'Verification code confirmed.',
    });
  } catch (err: unknown) {
    console.error('Failed to verify OTP:', err);
    return NextResponse.json(
      { error: 'Internal technical error verifying code.' },
      { status: 500 }
    );
  }
}

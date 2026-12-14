import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { newsletterSchema } from '@/lib/validators';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveClientIp } from '@/lib/request-ip';

export async function POST(req: Request) {
  try {
    const ip = resolveClientIp(req);
    const rateCheck = await checkRateLimit(`newsletter:${ip}`, 5, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const result = newsletterSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0]?.message || 'Invalid email address' },
        { status: 400 }
      );
    }

    const email = result.data.email.toLowerCase().trim();

    await prisma.newsletterSubscriber.upsert({
      where: { email },
      update: { isActive: true },
      create: { email, isActive: true },
    });

    return NextResponse.json({ success: true, message: 'Subscribed successfully' });
  } catch (error) {
    console.error('Newsletter error:', error);
    return NextResponse.json(
      { error: 'Failed to subscribe. Please try again.' },
      { status: 500 }
    );
  }
}


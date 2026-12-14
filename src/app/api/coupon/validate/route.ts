import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { couponApplySchema } from '@/lib/validators';
import { calculateCouponDiscount } from '@/lib/money';
import { checkRateLimit } from '@/lib/rate-limit';
import { resolveClientIp } from '@/lib/request-ip';

export async function POST(req: Request) {
  try {
    const ip = resolveClientIp(req);
    const rateCheck = await checkRateLimit(`coupon:${ip}`, 10, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many coupon attempts. Please slow down.' },
        { status: 429 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const result = couponApplySchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid coupon format' },
        { status: 400 }
      );
    }

    const { code, subtotal } = result.data;

    const coupon = await prisma.coupon.findUnique({
      where: { code },
    });

    if (!coupon || !coupon.isActive) {
      return NextResponse.json(
        { error: 'Invalid or inactive coupon code' },
        { status: 404 }
      );
    }

    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return NextResponse.json(
        { error: 'This coupon has expired' },
        { status: 400 }
      );
    }

    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) {
      return NextResponse.json(
        { error: 'This coupon usage limit has been reached' },
        { status: 400 }
      );
    }

    if (subtotal < coupon.minOrderValue) {
      const minInRupees = Math.round(coupon.minOrderValue / 100);
      return NextResponse.json(
        { error: `This coupon requires a minimum cart value of ₹${minInRupees.toLocaleString('en-IN')}` },
        { status: 400 }
      );
    }

    const discountAmount = calculateCouponDiscount(coupon, subtotal);

    return NextResponse.json({
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        discountAmount,
        minOrderValue: coupon.minOrderValue,
        maxDiscount: coupon.maxDiscount,
      },
    });
  } catch (error) {
    console.error('Coupon validation error:', error);
    return NextResponse.json(
      { error: 'Failed to apply coupon' },
      { status: 500 }
    );
  }
}


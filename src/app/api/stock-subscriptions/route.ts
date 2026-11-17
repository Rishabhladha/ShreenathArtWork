import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const SubscribeSchema = z.object({
  variantId: z.string().min(1, 'Variant ID is required'),
  email: z.string().email('Valid email is required'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SubscribeSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { variantId, email } = parsed.data;
    const cleanEmail = email.trim().toLowerCase();

    // Check if variant exists
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant) {
      return NextResponse.json({ error: 'Artwork variant not found' }, { status: 404 });
    }

    // Check if already subscribed
    const existing = await prisma.backInStockSubscription.findFirst({
      where: {
        variantId,
        email: cleanEmail,
        notified: false,
      },
    });

    if (existing) {
      return NextResponse.json({
        success: true,
        message: "You are already subscribed for alerts when this artwork piece is restocked.",
      });
    }

    await prisma.backInStockSubscription.create({
      data: {
        variantId,
        email: cleanEmail,
      },
    });

    return NextResponse.json({
      success: true,
      message: `We will notify you at ${cleanEmail} the moment our artists complete and restock this painting.`,
    });
  } catch (error) {
    console.error('Stock subscription error:', error);
    return NextResponse.json({ error: 'Failed to subscribe' }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const QuestionSchema = z.object({
  productId: z.string().min(1, 'Product ID is required'),
  question: z.string().min(5, 'Question must be at least 5 characters').max(500),
  askedByName: z.string().min(2, 'Name is required').max(100),
  askedByEmail: z.string().email('Valid email is required'),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get('productId');

    if (!productId) {
      return NextResponse.json({ error: 'productId parameter required' }, { status: 400 });
    }

    const questions = await prisma.productQuestion.findMany({
      where: {
        productId,
        isPublic: true,
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        question: true,
        askedByName: true,
        answer: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ questions });
  } catch (error) {
    console.error('Fetch questions error:', error);
    return NextResponse.json({ error: 'Failed to load questions' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = QuestionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { productId, question, askedByName, askedByEmail } = parsed.data;

    // Check if product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, title: true },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const created = await prisma.productQuestion.create({
      data: {
        productId,
        question: question.trim(),
        askedByName: askedByName.trim(),
        askedByEmail: askedByEmail.trim().toLowerCase(),
        isPublic: false, // moderated by gallery staff
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Thank you! Your question has been submitted to our gallery curator. We will respond promptly.',
      questionId: created.id,
    });
  } catch (error) {
    console.error('Submit question error:', error);
    return NextResponse.json({ error: 'Failed to submit question' }, { status: 500 });
  }
}

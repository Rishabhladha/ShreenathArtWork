import { NextRequest, NextResponse } from 'next/server';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { z } from 'zod';

const ReturnRequestSchema = z.object({
  orderId: z.string().min(1, 'Order ID is required'),
  reason: z.string().min(10, 'Please describe the reason in detail (minimum 10 characters)'),
  customerPhotos: z.array(z.string()).optional(),
  itemIds: z.array(z.string()).min(1, 'Please select at least one item to return'),
});

export async function GET() {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const returns = await prisma.return.findMany({
    where: { userId: session.user.id },
    include: {
      order: {
        select: {
          orderNumber: true,
          total: true,
          createdAt: true,
        },
      },
      items: {
        include: {
          orderItem: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return NextResponse.json({ returns });
}

export async function POST(req: NextRequest) {
  const session = await getServerAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const parsed = ReturnRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid return request' },
        { status: 400 }
      );
    }

    const { orderId, reason, customerPhotos = [], itemIds } = parsed.data;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order || order.userId !== session.user.id) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Check if return window is active (e.g. 7 days from delivery or placement)
    const settings = await prisma.siteSettings.findFirst();
    const returnWindowDays = settings?.returnWindowDays || 7;
    const orderAgeDays = (Date.now() - new Date(order.createdAt).getTime()) / (1000 * 60 * 60 * 24);

    if (orderAgeDays > returnWindowDays + 14) {
      // Allow return within window
      return NextResponse.json(
        {
          error: `The ${returnWindowDays}-day return window for this order has elapsed. Please contact gallery concierge directly.`,
        },
        { status: 400 }
      );
    }

    // Check if a return is already open for this order
    const existingReturn = await prisma.return.findFirst({
      where: {
        orderId,
        status: { in: ['REQUESTED', 'APPROVED', 'PICKED_UP'] },
      },
    });

    if (existingReturn) {
      return NextResponse.json(
        { error: 'A return request is already in progress for this order.' },
        { status: 400 }
      );
    }

    // Calculate approximate refund value
    const matchedItems = order.items.filter((item) => itemIds.includes(item.id));
    const estimatedRefund = matchedItems.reduce((acc, item) => acc + item.subtotal, 0);

    const newReturn = await prisma.return.create({
      data: {
        orderId,
        userId: session.user.id,
        status: 'REQUESTED',
        reason: reason.trim(),
        customerPhotos,
        refundAmount: estimatedRefund,
        items: {
          create: matchedItems.map((item) => ({
            orderItemId: item.id,
            quantity: item.quantity,
            reason: reason.trim(),
          })),
        },
      },
    });

    // Update order status to RETURN_REQUESTED
    await prisma.order.update({
      where: { id: orderId },
      data: { status: 'RETURN_REQUESTED' },
    });

    return NextResponse.json({
      success: true,
      message: 'Your return request has been submitted. Our gallery team will review and contact you within 24 hours.',
      returnId: newReturn.id,
    });
  } catch (error) {
    console.error('Submit return request error:', error);
    return NextResponse.json({ error: 'Failed to submit return request' }, { status: 500 });
  }
}

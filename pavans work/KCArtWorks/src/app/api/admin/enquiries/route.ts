import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';
import { adminEnquiryUpdateSchema } from '@/lib/validators';

export async function PUT(req: Request) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => null);
    const parsed = adminEnquiryUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid enquiry update payload' },
        { status: 400 }
      );
    }

    const { type, id, status, adminReplyNotes } = parsed.data;

    if (type === 'custom_order') {
      const updated = await prisma.customOrderRequest.update({
        where: { id },
        data: {
          status,
          adminReplyNotes: adminReplyNotes !== undefined ? adminReplyNotes : undefined,
        },
      });
      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'UPDATE_CUSTOM_ORDER_ENQUIRY',
        entity: 'CustomOrderRequest',
        entityId: id,
        details: { status },
      });
      return NextResponse.json({ success: true, item: updated });
    }

    const updated = await prisma.contactMessage.update({
      where: { id },
      data: {
        status,
        adminReplyNotes: adminReplyNotes !== undefined ? adminReplyNotes : undefined,
      },
    });
    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'UPDATE_CONTACT_ENQUIRY',
      entity: 'ContactMessage',
      entityId: id,
      details: { status },
    });
    return NextResponse.json({ success: true, item: updated });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2025' || error.code === 'P2023')) {
      return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });
    }
    console.error('Enquiry update error:', error);
    return NextResponse.json({ error: 'Failed to update enquiry' }, { status: 500 });
  }
}


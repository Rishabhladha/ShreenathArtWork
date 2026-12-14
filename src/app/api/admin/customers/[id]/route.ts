import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';
import { isPrismaMalformedIdError } from '@/lib/prisma-errors';

interface RouteProps {
  params: Promise<{ id: string }>;
}

export async function PUT(req: Request, { params }: RouteProps) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const { isActive } = body as { isActive?: unknown };

    if (typeof isActive !== 'boolean') {
      return NextResponse.json({ error: 'isActive boolean flag required' }, { status: 400 });
    }

    const targetUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true, email: true, isActive: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }

    // Protection 1: Prevent disabling OWNER accounts
    if (targetUser.role === 'OWNER' && isActive === false) {
      return NextResponse.json({ error: 'Gallery owner accounts cannot be disabled.' }, { status: 403 });
    }

    // Protection 2: Prevent self-lockout
    if (targetUser.id === session.user.id && isActive === false) {
      return NextResponse.json({ error: 'You cannot disable your own active session.' }, { status: 400 });
    }

    // Protection 3: Staff can only manage customer accounts
    if (session.user.role === 'STAFF' && targetUser.role !== 'CUSTOMER') {
      return NextResponse.json({ error: 'Staff members can only manage customer accounts.' }, { status: 403 });
    }

    const user = await prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id },
        data: { isActive },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          emailVerified: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!isActive) {
        await tx.session.deleteMany({
          where: { userId: id },
        });
      }

      return updatedUser;
    });

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: isActive ? 'ENABLE_CUSTOMER' : 'DISABLE_CUSTOMER',
      entity: 'User',
      entityId: id,
      details: { email: user.email },
    });

    return NextResponse.json({ success: true, user });
  } catch (error) {
    if (isPrismaMalformedIdError(error)) {
      return NextResponse.json({ error: 'Invalid customer ID format' }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
      return NextResponse.json({ error: 'Customer not found' }, { status: 404 });
    }
    console.error('Customer update error:', error);
    return NextResponse.json({ error: 'Failed to update customer' }, { status: 500 });
  }
}


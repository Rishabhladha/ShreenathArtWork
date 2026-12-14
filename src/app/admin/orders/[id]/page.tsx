import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { AdminOrderDetailManager } from '@/components/admin/AdminOrderDetailManager';
import { PATHS } from '@/lib/paths';
import { isValidObjectId } from '@/lib/account-sync-server';

interface OrderDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminOrderDetailPage({ params }: OrderDetailPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    notFound();
  }

  let order;
  try {
    order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payments: true,
        refunds: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
      notFound();
    }
    throw error;
  }

  if (!order) {
    notFound();
  }

  return <AdminOrderDetailManager order={order} />;
}

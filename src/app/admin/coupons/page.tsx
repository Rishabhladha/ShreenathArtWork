import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminCouponManager } from '@/components/admin/AdminCouponManager';
import { PATHS } from '@/lib/paths';

export default async function AdminCouponsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { redemptions: true } } },
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="border-b border-slate-200 dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-100">
          Discount Coupons ({coupons.length})
        </h1>
      </div>

      <AdminCouponManager initialCoupons={coupons} />
    </div>
  );
}

import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminCouponManager } from '@/components/admin/AdminCouponManager';
import { Tag } from 'lucide-react';

export default async function AdminCouponsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const coupons = await prisma.coupon.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { redemptions: true } } },
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <Tag className="w-6 h-6 text-blue-600" />
            <span>Discount Coupons & Campaigns ({coupons.length})</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create promotional percentage discounts or flat INR deductions with order value conditions.
          </p>
        </div>
      </div>

      <AdminCouponManager initialCoupons={coupons} />
    </div>
  );
}

import React from 'react';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { PATHS } from '@/lib/paths';
import { DeliveryManager } from '@/components/admin/DeliveryManager';
import { StatCard } from '@/components/admin/StatCard';
import { Truck, PackageCheck, Clock, CheckCircle2 } from 'lucide-react';

export default async function AdminDeliveryPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const [
    readyToPackCount,
    inTransitCount,
    deliveredCount,
    totalCount,
    orders,
  ] = await Promise.all([
    prisma.order.count({
      where: { status: { in: ['PLACED', 'CONFIRMED'] } },
    }),
    prisma.order.count({
      where: { status: { in: ['PACKED', 'SHIPPED'] } },
    }),
    prisma.order.count({
      where: { status: 'DELIVERED' },
    }),
    prisma.order.count(),
    prisma.order.findMany({
      include: {
        items: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* KPI Cards matching FundsRoom */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Ready to Pack"
          value={readyToPackCount}
          sublabel="Pending packaging"
          icon={Clock}
          accent="#F59E0B"
        />
        <StatCard
          label="In Transit / Dispatched"
          value={inTransitCount}
          sublabel="With courier partners"
          icon={Truck}
          accent="#2563EB"
        />
        <StatCard
          label="Delivered"
          value={deliveredCount}
          sublabel="Safe handovers"
          icon={CheckCircle2}
          accent="#10B981"
        />
        <StatCard
          label="Total Dispatches"
          value={totalCount}
          sublabel="All-time shipments"
          icon={PackageCheck}
          accent="#6C63FF"
        />
      </div>

      {/* Shipments Manager Table */}
      <DeliveryManager initialOrders={orders} />
    </div>
  );
}

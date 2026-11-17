import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { AdminInventoryManager } from '@/components/admin/AdminInventoryManager';
import { StatCard } from '@/components/admin/StatCard';
import { Warehouse, AlertTriangle, AlertCircle, DollarSign } from 'lucide-react';

export default async function AdminInventoryPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const [variants, auditLogs] = await Promise.all([
    prisma.productVariant.findMany({
      orderBy: { stock: 'asc' },
      include: {
        product: {
          select: {
            id: true,
            title: true,
            slug: true,
            images: {
              where: { isPrimary: true },
              take: 1,
              select: { url: true },
            },
          },
        },
      },
    }),
    prisma.auditLog.findMany({
      where: { action: 'ADJUST_STOCK' },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
  ]);

  const totalUnits = variants.reduce((sum, v) => sum + v.stock, 0);
  const outOfStockCount = variants.filter((v) => v.stock === 0).length;
  const lowStockCount = variants.filter((v) => v.stock > 0 && v.stock <= 2).length;
  const totalInventoryValue = variants.reduce((sum, v) => sum + v.stock * v.price, 0);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* ── KPI Cards ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Units on Hand"
          value={totalUnits}
          sublabel={`${variants.length} total size variant SKUs`}
          icon={Warehouse}
          accent="#0F172A"
        />
        <StatCard
          label="Stock Valuation"
          value={formatPrice(totalInventoryValue)}
          sublabel="Total retail asset value"
          icon={DollarSign}
          accent="#059669"
        />
        <StatCard
          label="Low Stock Reserves"
          value={lowStockCount}
          sublabel="1-2 paintings remaining"
          icon={AlertTriangle}
          accent="#D97706"
        />
        <StatCard
          label="Out of Stock"
          value={outOfStockCount}
          sublabel="Needs workshop replenishment"
          icon={AlertCircle}
          accent="#DC2626"
        />
      </div>

      {/* ── Inventory Manager (Table & Logs) ─────────────────────────────── */}
      <AdminInventoryManager initialVariants={variants} auditLogs={auditLogs} />
    </div>
  );
}

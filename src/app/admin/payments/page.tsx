import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import Link from 'next/link';
import { AdminPaymentsManager } from '@/components/admin/AdminPaymentsManager';

export default async function AdminPaymentsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const payments = await prisma.payment.findMany({
    orderBy: { createdAt: 'desc' },
    include: { order: true },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#D4AF37] font-mono font-semibold block">
            Financial Ledger & Reconciliation
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Payments, Gateways & Audit Reconciliation
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Gateway verification records, simulated/live Razorpay transaction IDs, and settlement fees.
          </p>
        </div>
      </div>

      <AdminPaymentsManager initialPayments={payments} />
    </div>
  );
}

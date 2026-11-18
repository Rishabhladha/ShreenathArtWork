import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import Link from 'next/link';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { StatCard } from '@/components/admin/StatCard';
import { CreditCard, DollarSign, CheckCircle2, AlertTriangle, TrendingUp } from 'lucide-react';

export default async function AdminPaymentsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const [payments, paidAggr, failedCount, paidCount] = await Promise.all([
    prisma.payment.findMany({
      orderBy: { createdAt: 'desc' },
      include: { order: true },
      take: 100,
    }),
    prisma.payment.aggregate({
      where: { status: 'PAID' },
      _sum: { amount: true },
    }),
    prisma.payment.count({ where: { status: 'FAILED' } }),
    prisma.payment.count({ where: { status: 'PAID' } }),
  ]);

  const totalCollected = paidAggr._sum.amount || 0;
  // Estimated profit margin ~52%
  const totalProfit = Math.round(totalCollected * 0.52);

  return (
    <div className="space-y-6">
      {/* KPI Cards (FundsRoom style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Collected Revenue"
          value={formatPrice(totalCollected)}
          sublabel="Settled gateway & COD"
          icon={TrendingUp}
          accent="#2563EB"
        />
        <StatCard
          label="Estimated Net Profit"
          value={formatPrice(totalProfit)}
          sublabel="Net profit margin ~52%"
          icon={DollarSign}
          accent="#10B981"
          trend="+₹"
          trendPositive={true}
        />
        <StatCard
          label="Successful Payments"
          value={paidCount}
          sublabel="Settled transactions"
          icon={CheckCircle2}
          accent="#059669"
        />
        <StatCard
          label="Failed / Incomplete"
          value={failedCount}
          sublabel="Dropped checkouts"
          icon={AlertTriangle}
          accent="#EF4444"
        />
      </div>

      {/* Payments Table matching FundsRoom .ledger-table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Gateway Transaction ID</th>
                <th>Order No.</th>
                <th>Date & Time</th>
                <th>Method / Provider</th>
                <th className="text-center">Status</th>
                <th className="text-right">Settled Amount</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                    No payment gateway transactions recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="font-mono text-xs font-semibold" style={{ color: 'var(--ink-dark)' }}>
                        {p.providerPaymentId || p.id}
                      </span>
                    </td>

                    <td>
                      {p.order ? (
                        <Link
                          href={`/admin/orders/${p.order.id}`}
                          className="font-mono font-bold text-xs hover:underline"
                          style={{ color: 'var(--violet)' }}
                        >
                          {p.order.orderNumber}
                        </Link>
                      ) : (
                        <span className="font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>—</span>
                      )}
                    </td>

                    <td>
                      <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
                        {new Date(p.createdAt).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </td>

                    <td>
                      <span className="stamp-badge text-[10px] py-0.5 px-2" style={{ background: 'var(--surface-2)', color: 'var(--ink-soft)', borderColor: 'var(--edge)' }}>
                        {p.provider} • {p.method}
                      </span>
                    </td>

                    <td className="text-center">
                      <StatusBadge status={p.status} />
                    </td>

                    <td className="text-right">
                      <span className="font-mono font-bold text-xs" style={{ color: 'var(--ink-dark)' }}>
                        {formatPrice(p.amount)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

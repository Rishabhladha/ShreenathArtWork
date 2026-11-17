import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { AdminCustomerToggle } from '@/components/admin/AdminCustomerToggle';

export default async function AdminCustomersPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const customers = await prisma.user.findMany({
    where: { role: 'CUSTOMER' },
    orderBy: { createdAt: 'desc' },
    include: {
      orders: {
        where: { paymentStatus: 'PAID' },
        select: { total: true },
      },
      _count: { select: { orders: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-[var(--edge)] pb-4">
        <h1 className="font-serif text-2xl font-bold text-[var(--ink-dark)]">
          Registered Customers ({customers.length})
        </h1>
        <p className="text-xs text-[var(--ink-soft)] mt-0.5">
          Collector accounts, lifetime spend, and account access status.
        </p>
      </div>

      <div className="ledger-table-container">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Collector</th>
              <th>Phone</th>
              <th>Registered</th>
              <th className="text-center">Orders</th>
              <th className="text-right">Lifetime Spend</th>
              <th className="text-right">Status / Access</th>
            </tr>
          </thead>
          <tbody>
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--ink-muted)]">
                  No registered customers yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const lifetimeSpend = c.orders.reduce((acc, o) => acc + o.total, 0);

                return (
                  <tr key={c.id}>
                    <td>
                      <p className="font-medium text-[var(--ink-dark)]">{c.name || 'Anonymous Collector'}</p>
                      <p className="text-[11px] text-[var(--ink-muted)]">{c.email}</p>
                    </td>
                    <td className="text-[var(--ink-soft)] font-mono font-mono-data">{c.phone || 'N/A'}</td>
                    <td className="text-[var(--ink-soft)]">
                      {new Date(c.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="text-center text-[var(--ink-mid)] font-mono font-mono-data">
                      {c._count.orders}
                    </td>
                    <td className="text-right font-medium text-[var(--ink-dark)] font-mono font-mono-data">
                      {formatPrice(lifetimeSpend)}
                    </td>
                    <td className="text-right">
                      <AdminCustomerToggle customerId={c.id} initialActive={c.isActive} />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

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
      <div className="border-b border-[#E2E8F0] pb-4">
        <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
          Registered Customers ({customers.length})
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Collector accounts, lifetime spend, and account access status.
        </p>
      </div>

      <div className="admin-card overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F8FAFC] text-slate-500 border-b border-[#E2E8F0] font-semibold text-[11px] uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3 font-semibold">Collector</th>
              <th className="py-2.5 px-3 font-semibold">Phone</th>
              <th className="py-2.5 px-3 font-semibold">Registered</th>
              <th className="py-2.5 px-3 font-semibold text-center">Orders</th>
              <th className="py-2.5 px-3 font-semibold text-right">Lifetime Spend</th>
              <th className="py-2.5 px-3 font-semibold text-right">Status / Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  No registered customers yet.
                </td>
              </tr>
            ) : (
              customers.map((c) => {
                const lifetimeSpend = c.orders.reduce((acc, o) => acc + o.total, 0);

                return (
                  <tr key={c.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-[#0F172A]">{c.name || 'Anonymous Collector'}</p>
                      <p className="text-[11px] text-slate-400">{c.email}</p>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-mono">{c.phone || 'N/A'}</td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {new Date(c.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-2.5 px-3 text-center text-slate-600 font-mono">
                      {c._count.orders}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[#0F172A] font-mono">
                      {formatPrice(lifetimeSpend)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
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

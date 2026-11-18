import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { AdminCustomerToggle } from '@/components/admin/AdminCustomerToggle';
import { StatCard } from '@/components/admin/StatCard';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Users, UserCheck, TrendingUp, ShoppingBag, Search, Eye } from 'lucide-react';

interface CustomersPageProps {
  searchParams: Promise<{
    search?: string;
  }>;
}

export default async function AdminCustomersPage({ searchParams }: CustomersPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const { search } = await searchParams;

  const whereClause: any = { role: 'CUSTOMER' };
  if (search && search.trim()) {
    const q = search.trim();
    whereClause.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { phone: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [totalCustomers, activeCustomers, customers] = await Promise.all([
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.user.count({ where: { role: 'CUSTOMER', isActive: true } }),
    prisma.user.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        orders: {
          where: { paymentStatus: 'PAID' },
          select: { total: true },
        },
        _count: { select: { orders: true, reviews: true } },
      },
      take: 100,
    }),
  ]);

  // Aggregate stats
  const totalLifetimeSpend = customers.reduce(
    (acc, c) => acc + c.orders.reduce((sum, o) => sum + o.total, 0),
    0
  );
  const repeatCustomersCount = customers.filter((c) => c._count.orders > 1).length;

  return (
    <div className="space-y-6">
      {/* KPI Cards (FundsRoom style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Collectors"
          value={totalCustomers}
          sublabel={`${activeCustomers} active accounts`}
          icon={Users}
          accent="#2563EB"
        />
        <StatCard
          label="Active Accounts"
          value={activeCustomers}
          sublabel="Eligible for checkout"
          icon={UserCheck}
          accent="#10B981"
        />
        <StatCard
          label="Total Spend"
          value={formatPrice(totalLifetimeSpend)}
          sublabel="Settled acquisitions"
          icon={TrendingUp}
          accent="#8B5CF6"
        />
        <StatCard
          label="Repeat Collectors"
          value={repeatCustomersCount}
          sublabel="Multiple order history"
          icon={ShoppingBag}
          accent="#F59E0B"
        />
      </div>

      {/* Search Input Card */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
        <form method="GET" className="relative flex-1" style={{ minWidth: '280px', maxWidth: '420px' }}>
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            type="search"
            name="search"
            defaultValue={search || ''}
            placeholder="Search by Collector name, email, or phone..."
            className="field-input"
            style={{ paddingLeft: '34px', paddingRight: '12px' }}
          />
        </form>

        <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
          Showing {customers.length} registered patron(s)
        </span>
      </div>

      {/* Customer Directory Table matching FundsRoom .ledger-table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Collector</th>
                <th>Contact</th>
                <th>Status</th>
                <th className="text-right">Orders</th>
                <th className="text-right">Lifetime Spend</th>
                <th>Joined</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                    No collectors found matching search criteria.
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const spend = c.orders.reduce((sum, o) => sum + o.total, 0);

                  return (
                    <tr key={c.id}>
                      {/* Name */}
                      <td>
                        <Link
                          href={`/admin/customers/${c.id}`}
                          className="font-medium text-sm hover:underline block"
                          style={{ color: 'var(--ink-dark)' }}
                        >
                          {c.name || 'Unnamed Collector'}
                        </Link>
                        <span className="font-mono text-[11px] block mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          ID: {c.id.slice(-8)}
                        </span>
                      </td>

                      {/* Contact */}
                      <td>
                        <div className="text-xs" style={{ color: 'var(--ink-soft)' }}>{c.email}</div>
                        {c.phone && (
                          <div className="font-mono text-[11px] mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                            {c.phone}
                          </div>
                        )}
                      </td>

                      {/* Status & Active Toggle */}
                      <td>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                          <AdminCustomerToggle
                            customerId={c.id}
                            initialActive={c.isActive}
                          />
                        </div>
                      </td>

                      {/* Orders Count */}
                      <td className="text-right">
                        <span className="font-mono font-semibold text-xs" style={{ color: 'var(--ink-dark)' }}>
                          {c._count.orders}
                        </span>
                      </td>

                      {/* Lifetime Spend */}
                      <td className="text-right">
                        <span className="font-mono font-bold text-xs" style={{ color: 'var(--ink-dark)' }}>
                          {formatPrice(spend)}
                        </span>
                      </td>

                      {/* Joined Date */}
                      <td>
                        <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
                          {new Date(c.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="text-right">
                        <Link
                          href={`/admin/customers/${c.id}`}
                          className="btn btn-ghost text-xs py-1 px-2.5 gap-1"
                        >
                          <Eye size={12} />
                          <span>View Profile</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

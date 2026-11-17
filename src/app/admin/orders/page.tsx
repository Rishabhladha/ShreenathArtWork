import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { Prisma, OrderStatus, PaymentStatus } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Search, ShoppingBag, Eye, Clock, CheckCircle2, Truck, PackageCheck, AlertCircle } from 'lucide-react';

interface OrdersPageProps {
  searchParams: Promise<{
    status?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    search?: string;
  }>;
}

export default async function AdminOrdersPage({ searchParams }: OrdersPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { status, paymentStatus, paymentMethod, search } = await searchParams;

  const where: Prisma.OrderWhereInput = {};
  if (status) {
    where.status = status as OrderStatus;
  }
  if (paymentStatus) {
    where.paymentStatus = paymentStatus as PaymentStatus;
  }
  if (paymentMethod) {
    where.paymentMethod = paymentMethod as Prisma.EnumPaymentMethodFilter['equals'];
  }
  if (search) {
    where.OR = [
      { orderNumber: { contains: search, mode: 'insensitive' } },
      { customerName: { contains: search, mode: 'insensitive' } },
      { customerPhone: { contains: search, mode: 'insensitive' } },
      { customerEmail: { contains: search, mode: 'insensitive' } },
    ];
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      items: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--edge)] pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[var(--ink-dark)]">
            Orders & Shipments ({orders.length})
          </h1>
          <p className="text-xs text-[var(--ink-soft)] mt-0.5">
            Process payments, manage courier waybills, and update temple art shipments.
          </p>
        </div>
      </div>

      {/* Filter Tabs / Quick Stats */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <form className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              name="search"
              defaultValue={search || ''}
              placeholder="Search by order number (e.g. SAW-), customer name or phone..."
              className="field-input pl-8 py-1.5 text-xs"
            />
          </div>
          <button type="submit" className="btn btn-ghost text-xs py-1.5 px-3">
            Search
          </button>
        </form>

        <div className="flex items-center gap-2 text-xs">
          {['ALL', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'].map((st) => (
            <a
              key={st}
              href={st === 'ALL' ? PATHS.admin.orders : `?status=${st}`}
              className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                (st === 'ALL' && !status) || status === st
                  ? 'bg-[#0B132B] dark:bg-[#E5C158] text-white dark:text-[#0B132B] border-[#0B132B] dark:border-[#E5C158] shadow-xs'
                  : 'bg-[var(--surface)] text-[var(--ink-soft)] border-[var(--edge)] hover:bg-[var(--surface-2)] hover:text-[var(--ink-dark)]'
              }`}
            >
              {st}
            </a>
          ))}
        </div>
      </div>

      {/* Orders Table with Visible Row & Column Gridlines */}
      <div className="ledger-table-container">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Order Number</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Artworks</th>
              <th>Fulfillment Status</th>
              <th>Payment</th>
              <th className="text-right">Total</th>
              <th className="text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[var(--ink-muted)]">
                  No orders found matching the filter criteria.
                </td>
              </tr>
            ) : (
              orders.map((ord) => (
                <tr key={ord.id}>
                  <td className="font-mono font-semibold text-[var(--ink-dark)]">
                    {ord.orderNumber}
                  </td>
                  <td className="text-[var(--ink-soft)]">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </td>
                  <td>
                    <p className="font-medium text-[var(--ink-dark)]">{ord.customerName}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{ord.customerPhone}</p>
                  </td>
                  <td>
                    <p className="font-medium text-[var(--ink-dark)]">
                      {ord.items.length} item{ord.items.length > 1 ? 's' : ''}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] truncate max-w-xs">
                      {ord.items.map((i) => i.titleSnapshot).join(', ')}
                    </p>
                  </td>
                  <td>
                    <span
                      className={`stamp-badge ${
                        ord.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                          : ord.status === 'SHIPPED'
                          ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800'
                          : ord.status === 'CONFIRMED' || ord.status === 'PACKED'
                          ? 'bg-indigo-50 text-indigo-700 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800'
                          : ord.status === 'CANCELLED'
                          ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                          : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`stamp-badge ${
                        ord.paymentStatus === 'PAID'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                          : ord.paymentStatus === 'FAILED'
                          ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                          : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                      }`}
                    >
                      {ord.paymentStatus} ({ord.paymentMethod})
                    </span>
                  </td>
                  <td className="text-right font-medium text-[var(--ink-dark)] font-mono-data">
                    {formatPrice(ord.total)}
                  </td>
                  <td className="text-right">
                    <Link
                      href={PATHS.admin.orderDetail(ord.id)}
                      className="btn btn-ghost text-xs py-1 px-2.5"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { Prisma, OrderStatus, PaymentStatus } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { StatCard } from '@/components/admin/StatCard';
import {
  Search,
  ShoppingBag,
  Eye,
  Clock,
  CheckCircle2,
  Truck,
  PackageCheck,
} from 'lucide-react';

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

  const [
    totalCount,
    pendingCount,
    shippedCount,
    deliveredCount,
    orders,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: ['PLACED', 'CONFIRMED', 'PACKED'] } } }),
    prisma.order.count({ where: { status: 'SHIPPED' } }),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
    prisma.order.findMany({
      where,
      include: {
        items: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  return (
    <div className="space-y-6">
      {/* KPI Cards (FundsRoom style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Orders"
          value={totalCount}
          sublabel="All transactions"
          icon={PackageCheck}
          accent="#2563EB"
        />
        <StatCard
          label="Pending Fulfillment"
          value={pendingCount}
          sublabel="Needs packing / dispatch"
          icon={Clock}
          accent="#F59E0B"
        />
        <StatCard
          label="In Transit"
          value={shippedCount}
          sublabel="Courier movement"
          icon={Truck}
          accent="#6C63FF"
        />
        <StatCard
          label="Delivered"
          value={deliveredCount}
          sublabel="Successfully received"
          icon={CheckCircle2}
          accent="#10B981"
        />
      </div>

      {/* Search & Filter Header (FundsRoom style) */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
        <form method="GET" className="flex flex-wrap items-center gap-3 flex-1">
          {/* Search Input */}
          <div className="relative flex-1" style={{ minWidth: '240px', maxWidth: '380px' }}>
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--ink-muted)' }}
            />
            <input
              type="search"
              name="search"
              defaultValue={search || ''}
              placeholder="Search by Order #, Collector name, phone..."
              className="field-input text-xs"
              style={{ paddingLeft: '32px' }}
            />
          </div>

          {/* Status Filter */}
          <select
            name="status"
            defaultValue={status || ''}
            className="field-input text-xs"
            style={{ width: 'auto', minWidth: '130px' }}
          >
            <option value="">All Fulfillment</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PACKED">Packed</option>
            <option value="SHIPPED">Shipped</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Payment Status Filter */}
          <select
            name="paymentStatus"
            defaultValue={paymentStatus || ''}
            className="field-input text-xs"
            style={{ width: 'auto', minWidth: '130px' }}
          >
            <option value="">All Payments</option>
            <option value="PAID">Paid</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <button type="submit" className="btn btn-ghost text-xs py-1.5 px-3">
            Apply Filter
          </button>
        </form>

        <Link href="/admin/delivery" className="btn btn-primary text-xs py-1.5 px-3.5 gap-1.5">
          <Truck size={14} />
          <span>Dispatch Hub</span>
        </Link>
      </div>

      {/* Orders Table matching FundsRoom .ledger-table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Order No.</th>
                <th>Collector</th>
                <th>Artworks</th>
                <th>Order Status</th>
                <th>Payment</th>
                <th className="text-right">Total Amount</th>
                <th>Date</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                    No orders found matching criteria.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id}>
                    <td>
                      <Link
                        href={PATHS.admin.orderDetail(ord.id)}
                        className="font-mono font-bold hover:underline block"
                        style={{ color: 'var(--ink-dark)' }}
                      >
                        {ord.orderNumber}
                      </Link>
                    </td>

                    <td>
                      <div className="font-medium text-xs" style={{ color: 'var(--ink-dark)' }}>{ord.customerName}</div>
                      <div className="font-mono text-[11px]" style={{ color: 'var(--ink-soft)' }}>{ord.customerPhone}</div>
                    </td>

                    <td>
                      <span className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                        {ord.items.length} item{ord.items.length !== 1 ? 's' : ''}
                      </span>
                    </td>

                    <td>
                      <StatusBadge status={ord.status} />
                    </td>

                    <td>
                      <StatusBadge status={ord.paymentStatus} />
                    </td>

                    <td className="text-right">
                      <span className="font-mono font-bold text-xs" style={{ color: 'var(--ink-dark)' }}>
                        {formatPrice(ord.total)}
                      </span>
                    </td>

                    <td>
                      <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </td>

                    <td className="text-right">
                      <Link
                        href={PATHS.admin.orderDetail(ord.id)}
                        className="btn btn-ghost text-xs py-1 px-2.5 gap-1"
                      >
                        <Eye size={12} />
                        <span>Manage</span>
                      </Link>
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

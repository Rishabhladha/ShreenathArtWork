import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import {
  TrendingUp,
  ShoppingBag,
  Users,
  AlertTriangle,
  Clock,
  ArrowRight,
  CreditCard,
  Plus,
  Warehouse,
  MailQuestion,
  CheckCircle2,
  Calendar,
  Sparkles,
  RotateCcw,
  BadgeDollarSign,
} from 'lucide-react';

export default async function AdminDashboardPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalOrders,
    pendingOrdersCount,
    paidOrders,
    unpaidOrdersCount,
    revenueTodayAggr,
    revenue7DaysAggr,
    revenue30DaysAggr,
    revenueAllTimeAggr,
    lowStockVariants,
    totalCustomers,
    recentOrders,
    inquiriesCount,
    returnsCount,
    totalProducts,
    paidOrdersWithCost,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: ['PLACED', 'CONFIRMED', 'PROCESSING'] } } }),
    prisma.order.count({ where: { paymentStatus: 'PAID' } }),
    prisma.order.count({ where: { paymentStatus: { in: ['CREATED', 'PENDING'] } } }),
    prisma.order.aggregate({
      where: { paymentStatus: 'PAID', createdAt: { gte: todayStart } },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { paymentStatus: 'PAID', createdAt: { gte: sevenDaysAgo } },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { paymentStatus: 'PAID', createdAt: { gte: thirtyDaysAgo } },
      _sum: { total: true },
    }),
    prisma.order.aggregate({
      where: { paymentStatus: 'PAID' },
      _sum: { total: true },
    }),
    prisma.productVariant.findMany({
      where: { stock: { lte: 2 } },
      include: { product: true },
      take: 6,
    }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      include: { items: true },
    }),
    prisma.contactMessage.count({ where: { status: 'NEW' } }),
    prisma.return.count({ where: { status: 'REQUESTED' } }),
    prisma.product.count(),
    prisma.order.findMany({
      where: { paymentStatus: 'PAID' },
      select: {
        items: {
          select: {
            subtotal: true,
            quantity: true,
            variant: {
              select: { costPrice: true },
            },
          },
        },
      },
      take: 100,
    }),
  ]);

  const revenueToday = revenueTodayAggr._sum.total || 0;
  const revenue7Days = revenue7DaysAggr._sum.total || 0;
  const revenue30Days = revenue30DaysAggr._sum.total || 0;
  const revenueAllTime = revenueAllTimeAggr._sum.total || 0;

  // Compute Real Gross Profit from variant costPrice (no fake 52% margin)
  let trackedRevenue = 0;
  let trackedCost = 0;
  let itemsWithCostCount = 0;

  for (const ord of paidOrdersWithCost) {
    for (const item of ord.items) {
      if (item.variant?.costPrice && item.variant.costPrice > 0) {
        trackedCost += item.variant.costPrice * item.quantity;
        trackedRevenue += item.subtotal;
        itemsWithCostCount++;
      }
    }
  }

  const realGrossProfit = Math.max(0, trackedRevenue - trackedCost);

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'SHIPPED':
      case 'OUT_FOR_DELIVERY':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'CONFIRMED':
      case 'PROCESSING':
      case 'PACKED':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'CANCELLED':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'RETURN_REQUESTED':
      case 'RETURNED':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getPaymentStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'REFUNDED':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'FAILED':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  };

  return (
    <div className="space-y-8 max-w-7xl">
      {/* Title & Quick Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--edge)] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--ink-dark)] tracking-tight">
              Atelier Management Backoffice
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#0B132B] dark:bg-[#E5C158] text-[#D4AF37] dark:text-[#0B132B] border border-[#1E293B] dark:border-[#E5C158]">
              PRODUCTION
            </span>
          </div>
          <p className="text-xs text-[var(--ink-soft)] mt-1 font-sans">
            Real-time artwork commerce, workshop orders, inventory levels, and collector relations.
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={PATHS.admin.productNew}
            className="btn btn-primary"
          >
            <Plus className="w-4 h-4 text-[var(--gold)]" />
            <span>Add New Painting</span>
          </Link>
          <Link
            href={PATHS.admin.orders}
            className="btn btn-ghost"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[var(--ink-soft)]" />
            <span>Manage Orders</span>
          </Link>
          <Link
            href="/admin/returns"
            className="btn btn-ghost"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--ink-soft)]" />
            <span>Returns Queue {returnsCount > 0 && `(${returnsCount})`}</span>
          </Link>
        </div>
      </div>

      {/* Revenue & Profit KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Today */}
        <div className="stat-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-soft)]">
            <span className="text-[11px] uppercase tracking-wider font-mono font-semibold">
              Today&apos;s Revenue
            </span>
            <div className="w-7 h-7 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-[var(--ink-dark)] font-mono-data">
            {formatPrice(revenueToday)}
          </p>
          <p className="text-[11px] text-[var(--ink-soft)] flex items-center gap-1 font-sans">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Settled orders since midnight</span>
          </p>
        </div>

        {/* 7 Days */}
        <div className="stat-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-soft)]">
            <span className="text-[11px] uppercase tracking-wider font-mono font-semibold">
              Past 7 Days
            </span>
            <div className="w-7 h-7 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Calendar className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-[var(--ink-dark)] font-mono-data">
            {formatPrice(revenue7Days)}
          </p>
          <p className="text-[11px] text-[var(--ink-soft)] font-sans">Trailing 7-day sales performance</p>
        </div>

        {/* Real Gross Profit (Computed from variant costPrice) */}
        <div className="stat-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[var(--ink-soft)]">
            <span className="text-[11px] uppercase tracking-wider font-mono font-semibold">
              Real Gross Profit
            </span>
            <div className="w-7 h-7 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <BadgeDollarSign className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-data">
            {itemsWithCostCount > 0 ? formatPrice(realGrossProfit) : 'Pending Costs'}
          </p>
          <p className="text-[11px] text-[var(--ink-soft)] font-sans">
            {itemsWithCostCount > 0
              ? `Real margin from ${itemsWithCostCount} items with recorded costPrice`
              : 'Add costPrice to variants to compute exact margin'}
          </p>
        </div>

        {/* All-time Revenue */}
        <div className="p-5 bg-gradient-to-br from-[#0B132B] to-[#162244] dark:from-[#060911] dark:to-[#0E1626] text-white border border-[#1E293B] rounded-lg space-y-2 shadow-sm">
          <div className="flex items-center justify-between text-[var(--gold)]">
            <span className="text-[11px] uppercase tracking-wider font-mono font-semibold">
              All-Time Revenue
            </span>
            <div className="w-7 h-7 rounded-md bg-white/10 flex items-center justify-center text-[var(--gold)]">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="font-serif text-2xl sm:text-3xl font-bold text-white font-mono-data">
            {formatPrice(revenueAllTime)}
          </p>
          <p className="text-[11px] text-[#94A3B8]">Net collected through gateway & COD</p>
        </div>
      </div>

      {/* Operational Status Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Link
          href={PATHS.admin.orders}
          className="stat-card p-4.5 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-soft)]">Total Orders</span>
            <ShoppingBag className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--ink-dark)]" />
          </div>
          <p className="font-serif text-2xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">{totalOrders}</p>
        </Link>

        <Link
          href={`${PATHS.admin.orders}?status=PLACED`}
          className="stat-card p-4.5 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-soft)]">Fulfillment Queue</span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <p className="font-serif text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono-data">
              {pendingOrdersCount}
            </p>
            <span className="text-[10px] text-[var(--ink-soft)]">pending</span>
          </div>
        </Link>

        <Link
          href={PATHS.admin.payments}
          className="stat-card p-4.5 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-soft)]">Settled / Unpaid</span>
            <CreditCard className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--ink-dark)]" />
          </div>
          <p className="font-serif text-xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">
            {paidOrders} <span className="text-xs font-normal text-[var(--ink-muted)]">/ {unpaidOrdersCount}</span>
          </p>
        </Link>

        <Link
          href={PATHS.admin.customers}
          className="stat-card p-4.5 group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-soft)]">Patrons & Collectors</span>
            <Users className="w-4 h-4 text-[var(--ink-muted)] group-hover:text-[var(--ink-dark)]" />
          </div>
          <p className="font-serif text-2xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">
            {totalCustomers}
          </p>
        </Link>
      </div>

      {/* Main Grid: Orders & Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Orders Table */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-lg font-bold text-[var(--ink-dark)]">
                Recent Orders
              </h2>
              <p className="text-xs text-[var(--ink-soft)]">
                Latest artwork acquisitions and fulfillment status.
              </p>
            </div>
            <Link
              href={PATHS.admin.orders}
              className="text-xs font-semibold text-[var(--ink-dark)] hover:text-[var(--gold)] flex items-center gap-1 transition-colors"
            >
              <span>View all orders</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="card p-12 text-center text-xs text-[var(--ink-soft)] space-y-2">
              <ShoppingBag className="w-8 h-8 mx-auto text-[var(--gold)]" />
              <p className="font-semibold text-sm text-[var(--ink-dark)]">No orders recorded yet</p>
              <p>Customer checkout orders will appear here automatically with full tracking.</p>
            </div>
          ) : (
            <div className="ledger-table-container">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Collector</th>
                    <th>Fulfillment</th>
                    <th>Payment</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="font-mono font-semibold text-[var(--ink-dark)] font-mono-data">
                        <Link
                          href={PATHS.admin.orderDetail(ord.id)}
                          className="hover:underline hover:text-blue-600 dark:hover:text-blue-400"
                        >
                          {ord.orderNumber}
                        </Link>
                        <span className="block text-[10px] text-[var(--ink-muted)] font-sans font-normal mt-0.5">
                          {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </span>
                      </td>
                      <td>
                        <p className="font-semibold text-[var(--ink-dark)] truncate max-w-[150px]">
                          {ord.customerName}
                        </p>
                        <p className="text-[10px] text-[var(--ink-soft)]">{ord.items.length} {ord.items.length === 1 ? 'painting' : 'paintings'}</p>
                      </td>
                      <td>
                        <span
                          className={`stamp-badge ${getOrderStatusBadge(
                            ord.status
                          )}`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`stamp-badge ${getPaymentStatusBadge(
                            ord.paymentStatus
                          )}`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </td>
                      <td className="text-right font-bold text-[var(--ink-dark)] font-mono-data">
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Operational Sidebar (Stock & Messages) */}
        <div className="space-y-6">
          {/* Low Stock Alerts */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-sm font-bold text-[var(--ink-dark)] flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Low Inventory Notice</span>
              </h2>
              <Link
                href={PATHS.admin.inventory}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold"
              >
                Stock View
              </Link>
            </div>

            {lowStockVariants.length === 0 ? (
              <p className="text-xs text-[var(--ink-soft)]">
                All workshop artworks currently maintain healthy inventory reserves.
              </p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {lowStockVariants.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 bg-[var(--surface-2)] border border-[var(--edge)] rounded-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[var(--ink-dark)] truncate">{v.product.title}</p>
                      <p className="text-[10px] text-[var(--ink-muted)]">
                        {v.size} {v.frame ? `• ${v.frame}` : ''}
                      </p>
                    </div>
                    <span
                      className={`stamp-badge shrink-0 ${
                        v.stock === 0
                          ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                          : 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                      }`}
                    >
                      {v.stock === 0 ? 'Out of Stock' : `${v.stock} left`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Pending Inquiries */}
          <div className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-sm font-bold text-[var(--ink-dark)] flex items-center gap-1.5">
                <MailQuestion className="w-4 h-4 text-[var(--ink-dark)]" />
                <span>Patron Inquiries</span>
              </h2>
              {inquiriesCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--gold)] text-[#0B132B]">
                  {inquiriesCount} new
                </span>
              )}
            </div>

            <p className="text-xs text-[var(--ink-soft)]">
              {inquiriesCount === 0
                ? 'All custom commission requests and inquiries are answered.'
                : `You have ${inquiriesCount} unread patron messages awaiting curator response.`}
            </p>

            <Link
              href={PATHS.admin.enquiries}
              className="btn btn-ghost text-xs py-2 px-3 w-full flex items-center justify-center gap-1.5"
            >
              <span>Open Inquiries Portal</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {/* Quick Stats Summary */}
          <div className="p-4 bg-[var(--surface-2)] border border-[var(--edge)] rounded-md text-xs space-y-2">
            <p className="font-semibold text-[var(--ink-dark)] text-[11px] uppercase tracking-wider font-mono">
              Workshop Overview
            </p>
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span>Active Artwork Catalog:</span>
              <span className="font-semibold text-[var(--ink-dark)] font-mono-data">{totalProducts} paintings</span>
            </div>
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span>Registered Collectors:</span>
              <span className="font-semibold text-[var(--ink-dark)] font-mono-data">{totalCustomers} accounts</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

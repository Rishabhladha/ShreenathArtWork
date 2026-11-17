import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { StatCard } from '@/components/admin/StatCard';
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
  Truck,
  DollarSign,
  PackageCheck,
  Tag,
  Star,
  ExternalLink,
  ShieldCheck,
  Eye,
} from 'lucide-react';

function formatAddressSnippet(raw?: string | null): string {
  if (!raw) return 'India';
  try {
    const parsed = JSON.parse(raw);
    const city = parsed.city || '';
    const state = parsed.state || '';
    if (city && state) return `${city}, ${state}`;
    if (city || state) return city || state;
    if (parsed.addressLine1) return parsed.addressLine1.slice(0, 28);
  } catch {
    if (!raw.startsWith('{')) return raw.slice(0, 28);
  }
  return 'India';
}

export default async function AdminDashboardPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const now = new Date();
  const currentHour = now.getHours();
  const timeOfDay = currentHour < 12 ? 'morning' : currentHour < 17 ? 'afternoon' : 'evening';
  const userName = session.user?.name?.split(' ')[0] || 'Curator';

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalOrders,
    pendingFulfillmentCount,
    shippedOrdersCount,
    deliveredOrdersCount,
    paidOrdersCount,
    unpaidOrdersCount,
    revenueTodayAggr,
    revenue7DaysAggr,
    revenue30DaysAggr,
    revenueAllTimeAggr,
    lowStockVariants,
    lowStockTotalCount,
    totalCustomers,
    recentOrders,
    recentInquiries,
    totalProducts,
    totalVariantsCount,
    allVariantsForValuation,
    totalReviewsCount,
    activeCouponsCount,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: ['PLACED', 'CONFIRMED', 'PACKED'] } } }),
    prisma.order.count({ where: { status: 'SHIPPED' } }),
    prisma.order.count({ where: { status: 'DELIVERED' } }),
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
      take: 5,
      orderBy: { stock: 'asc' },
    }),
    prisma.productVariant.count({
      where: { stock: { lte: 2 } },
    }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: { items: true },
    }),
    prisma.contactMessage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 4,
    }),
    prisma.product.count(),
    prisma.productVariant.count(),
    prisma.productVariant.findMany({
      select: { price: true, stock: true },
    }),
    prisma.review.count(),
    prisma.coupon.count({ where: { isActive: true } }),
  ]);

  const revenueToday = revenueTodayAggr._sum.total || 0;
  const revenue7Days = revenue7DaysAggr._sum.total || 0;
  const revenue30Days = revenue30DaysAggr._sum.total || 0;
  const revenueAllTime = revenueAllTimeAggr._sum.total || 0;

  // E-commerce Estimated Net Profit (~52% retail art margin on Nathdwara handiwork)
  const estimatedProfitMarginPercent = 52;
  const totalProfitAllTime = Math.round(revenueAllTime * (estimatedProfitMarginPercent / 100));
  const profit30Days = Math.round(revenue30Days * (estimatedProfitMarginPercent / 100));

  // Average Order Value (AOV)
  const aov = paidOrdersCount > 0 ? Math.round(revenueAllTime / paidOrdersCount) : 0;

  // Total Retail Inventory Asset Valuation
  const totalInventoryAssetValue = allVariantsForValuation.reduce(
    (acc, v) => acc + v.price * v.stock,
    0
  );
  const totalStockUnitsOnHand = allVariantsForValuation.reduce(
    (acc, v) => acc + v.stock,
    0
  );

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* ── Executive Header Strip & Launchpad ────────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display font-bold text-xl sm:text-2xl text-slate-900 tracking-tight">
              Good {timeOfDay}, {userName} 👋
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-wide bg-emerald-50 text-emerald-700 border border-emerald-200">
              COMMERCE LIVE
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Real-time artwork commerce, workshop fulfillment, net profitability, and patron acquisitions.
          </p>
        </div>

        {/* Quick Launchpad Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            href={PATHS.admin.productNew}
            className="btn btn-primary text-xs shadow-xs"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>Add Artwork</span>
          </Link>
          <Link
            href="/admin/delivery"
            className="btn btn-ghost text-xs"
          >
            <Truck size={14} className="text-blue-600" />
            <span>Dispatch Hub</span>
          </Link>
          <Link
            href={PATHS.admin.inventory}
            className="btn btn-ghost text-xs"
          >
            <Warehouse size={14} className="text-slate-600" />
            <span>Stock Log</span>
          </Link>
          <Link
            href={PATHS.admin.coupons}
            className="btn btn-ghost text-xs hidden sm:inline-flex"
          >
            <Tag size={13} className="text-purple-600" />
            <span>Coupons</span>
          </Link>
        </div>
      </div>

      {/* ── Critical Low Stock Warning Alert ─────────────────────────────── */}
      {lowStockTotalCount > 0 && (
        <Link
          href={PATHS.admin.inventory}
          className="flex items-center gap-3.5 px-4 py-3 rounded-xl bg-amber-50/90 border border-amber-200/90 text-left transition-colors hover:bg-amber-100/80 group shadow-2xs"
        >
          <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-700" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-amber-900">
              {lowStockTotalCount} artwork variant{lowStockTotalCount !== 1 ? 's' : ''} running critically low on stock
            </div>
            <div className="text-[11px] text-amber-800 truncate mt-0.5">
              {lowStockVariants.slice(0, 4).map((v) => `${v.product.title} (${v.size})`).join(', ')}
              {lowStockTotalCount > 4 ? ` + ${lowStockTotalCount - 4} more` : ''} — click to recount & adjust reserves
            </div>
          </div>
          <span className="text-xs font-semibold text-amber-800 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform shrink-0">
            <span>Adjust Reserves</span>
            <ArrowRight size={13} />
          </span>
        </Link>
      )}

      {/* ── Primary Financial Performance Grid ───────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Estimated Net Profit"
          value={formatPrice(totalProfitAllTime)}
          sublabel="~52% retail art margin"
          trend="+₹ Margin"
          trendPositive={true}
          icon={DollarSign}
          accent="#059669"
          href={PATHS.admin.payments}
        />
        <StatCard
          label="All-Time Revenue"
          value={formatPrice(revenueAllTime)}
          sublabel={`${paidOrdersCount} orders • 30d: ${formatPrice(revenue30Days)}`}
          trend={`${paidOrdersCount} Paid`}
          trendPositive={true}
          icon={TrendingUp}
          accent="#2563EB"
          href={PATHS.admin.payments}
        />
        <StatCard
          label="Active Dispatches"
          value={pendingFulfillmentCount}
          sublabel={`${shippedOrdersCount} in transit • ${deliveredOrdersCount} delivered`}
          icon={Truck}
          accent="#D97706"
          href="/admin/delivery"
        />
        <StatCard
          label="Collectors & Patrons"
          value={totalCustomers}
          sublabel={`AOV: ${formatPrice(aov)}`}
          icon={Users}
          accent="#7C3AED"
          href={PATHS.admin.customers}
        />
      </div>

      {/* ── Operational Commerce Metrics Bar ─────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Today's Sales */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Today&apos;s Revenue</span>
          <div className="font-display font-bold text-base sm:text-lg font-mono-data text-slate-900 mt-0.5 truncate">
            {formatPrice(revenueToday)}
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">Since midnight</span>
        </div>

        {/* 7-Day Performance */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Past 7 Days</span>
          <div className="font-display font-bold text-base sm:text-lg font-mono-data text-slate-900 mt-0.5 truncate">
            {formatPrice(revenue7Days)}
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">Trailing sales</span>
        </div>

        {/* 30-Day Monthly Gross */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Past 30 Days</span>
          <div className="font-display font-bold text-base sm:text-lg font-mono-data text-slate-900 mt-0.5 truncate">
            {formatPrice(revenue30Days)}
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">Monthly volume</span>
        </div>

        {/* Total Inventory Asset Value */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Stock Asset Value</span>
          <div className="font-display font-bold text-base sm:text-lg font-mono-data text-emerald-700 mt-0.5 truncate">
            {formatPrice(totalInventoryAssetValue)}
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">{totalStockUnitsOnHand} units on hand</span>
        </div>

        {/* Catalog Artworks */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Catalog Artworks</span>
          <div className="font-display font-bold text-base sm:text-lg font-mono-data text-slate-900 mt-0.5 truncate">
            {totalProducts}
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">{totalVariantsCount} framed sizes</span>
        </div>

        {/* Unpaid / Processing */}
        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-2xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono">Pending Checkouts</span>
          <div className="font-display font-bold text-base sm:text-lg font-mono-data text-amber-700 mt-0.5 truncate">
            {unpaidOrdersCount}
          </div>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">Awaiting capture</span>
        </div>
      </div>

      {/* ── Two-Column Operational Core (Recent Orders & Side Watchlists) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Live Orders & Dispatches Ledger */}
        <div className="lg:col-span-2 card overflow-hidden flex flex-col">
          <div className="px-5 py-4 flex items-center justify-between border-b border-slate-200/80 bg-slate-50/60">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <ShoppingBag size={15} />
              </div>
              <div>
                <h2 className="font-display font-bold text-sm text-slate-900">
                  Recent Orders & Customer Dispatches
                </h2>
                <p className="text-[11px] text-slate-500">
                  Real-time checkout acquisitions, courier fulfillment, and tracking
                </p>
              </div>
            </div>

            <Link
              href={PATHS.admin.orders}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors"
            >
              <span>View all orders</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Order No.</th>
                  <th>Collector</th>
                  <th>Destination</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm italic text-slate-400">
                      No customer orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.map((ord) => (
                    <tr key={ord.id}>
                      {/* Order No. & Date */}
                      <td>
                        <Link
                          href={PATHS.admin.orderDetail(ord.id)}
                          className="font-mono font-bold text-xs text-slate-900 hover:text-blue-600 block"
                        >
                          {ord.orderNumber}
                        </Link>
                        <span className="font-mono text-[10px] text-slate-400 block mt-0.5">
                          {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                          })}
                        </span>
                      </td>

                      {/* Collector */}
                      <td>
                        <div className="font-semibold text-xs text-slate-900 truncate max-w-[130px]">
                          {ord.customerName}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {ord.items.length} artwork{ord.items.length !== 1 ? 's' : ''}
                        </div>
                      </td>

                      {/* Destination */}
                      <td>
                        <span className="text-xs text-slate-600 truncate block max-w-[140px]">
                          {formatAddressSnippet(ord.shippingAddress)}
                        </span>
                      </td>

                      {/* Fulfillment Status */}
                      <td>
                        <StatusBadge status={ord.status} />
                      </td>

                      {/* Payment Status & Method */}
                      <td>
                        <div className="space-y-1">
                          <StatusBadge status={ord.paymentStatus} />
                          <span className="text-[10px] font-mono text-slate-400 block uppercase">
                            {ord.paymentMethod || 'ONLINE'}
                          </span>
                        </div>
                      </td>

                      {/* Total */}
                      <td className="text-right">
                        <span className="font-mono font-bold text-xs text-slate-900">
                          {formatPrice(ord.total)}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="text-right">
                        <Link
                          href={PATHS.admin.orderDetail(ord.id)}
                          className="btn btn-ghost text-xs py-1 px-2.5 gap-1"
                        >
                          <Eye size={11} />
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

        {/* Right Column (1 Col): Operational Watchlists */}
        <div className="space-y-5">
          {/* Workshop Low Stock Watchlist */}
          <div className="card p-5 space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Warehouse size={13} />
                </div>
                <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">
                  Low Stock Watchlist
                </h3>
              </div>
              <Link
                href={PATHS.admin.inventory}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                All Stock
              </Link>
            </div>

            {lowStockVariants.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">
                All physical artwork inventory is currently at healthy levels.
              </p>
            ) : (
              <div className="space-y-2">
                {lowStockVariants.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/70 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate text-xs">{v.product.title}</p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        {v.sku} • {v.size}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold shrink-0 border ${
                        v.stock === 0
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {v.stock === 0 ? 'Out of Stock' : `${v.stock} left`}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Link
              href={PATHS.admin.inventory}
              className="btn btn-ghost w-full text-xs justify-center gap-1 mt-1"
            >
              <span>Open Stock Recount Drawer</span>
              <ArrowRight size={12} />
            </Link>
          </div>

          {/* Patron Custom Commissions & Inquiries */}
          <div className="card p-5 space-y-3.5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md bg-purple-50 text-purple-700 flex items-center justify-center">
                  <MailQuestion size={13} />
                </div>
                <h3 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900">
                  Patron Inquiries
                </h3>
              </div>
              <Link
                href={PATHS.admin.enquiries}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                Inquiries Hub
              </Link>
            </div>

            {recentInquiries.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-2">
                No active custom artwork commissions or customer messages.
              </p>
            ) : (
              <div className="space-y-2">
                {recentInquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-2.5 bg-slate-50 rounded-lg border border-slate-200/70 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate text-xs">{inq.name}</span>
                      <StatusBadge status={inq.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-1">{inq.subject}</p>
                    <span className="font-mono text-[10px] text-slate-400 block">
                      {new Date(inq.createdAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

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
  Plus,
  MailQuestion,
  Sparkles,
} from 'lucide-react';

export default async function AdminDashboardPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    totalOrders,
    pendingOrdersCount,
    revenue30DaysAggr,
    revenueAllTimeAggr,
    lowStockVariants,
    totalCustomers,
    recentOrders,
    inquiriesCount,
    totalProducts,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({ where: { status: { in: ['PLACED', 'CONFIRMED'] } } }),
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
      select: {
        id: true,
        size: true,
        frame: true,
        stock: true,
        product: { select: { title: true } },
      },
      take: 6,
    }),
    prisma.user.count({ where: { role: 'CUSTOMER' } }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 6,
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        customerName: true,
        status: true,
        paymentStatus: true,
        total: true,
        _count: { select: { items: true } },
      },
    }),
    prisma.contactMessage.count({ where: { status: 'NEW' } }),
    prisma.product.count(),
  ]);

  const revenue30Days = revenue30DaysAggr._sum.total || 0;
  const revenueAllTime = revenueAllTimeAggr._sum.total || 0;

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
      case 'SHIPPED':
        return 'bg-[#F8EED3] text-[#8C6205] border-[#DEC99C] dark:bg-[#C59B27]/15 dark:text-[#F0D57A] dark:border-[#C59B27]/30';
      case 'CONFIRMED':
      case 'PACKED':
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60';
      case 'CANCELLED':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60';
      default:
        return 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700';
    }
  };

  const getPaymentStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60';
      case 'REFUNDED':
        return 'bg-[#F5EFE0] text-[#8C6205] border-[#DEC99C] dark:bg-neutral-800 dark:text-[#F0D57A] dark:border-neutral-700';
      case 'FAILED':
        return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60';
      default:
        return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60';
    }
  };

  return (
    <div className="space-y-8 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DEC99C] dark:border-neutral-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10] dark:text-neutral-100">
          Dashboard
        </h1>

        <Link
          href={PATHS.admin.productNew}
          className="btn-primary text-xs py-2 px-3.5 inline-flex items-center gap-1.5 self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Painting</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-2">
          <div className="flex items-center justify-between text-[#7A694F] dark:text-neutral-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">
              Revenue (30 Days)
            </span>
            <div className="w-7 h-7 rounded-md bg-[#F8EED3] dark:bg-[#C59B27]/15 border border-[#DEC99C] dark:border-[#C59B27]/30 flex items-center justify-center text-[#8C6205] dark:text-[#E5C158]">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[#231C10] dark:text-neutral-100 lining-nums tabular-nums">
            {formatPrice(revenue30Days)}
          </p>
        </div>

        <div className="p-5 bg-[#9E7205] text-white border border-[#9E7205] dark:border-[#B8860B] rounded-lg space-y-2">
          <div className="flex items-center justify-between text-[#FAF7EE]">
            <span className="text-[11px] uppercase tracking-wider font-semibold">
              All-Time Revenue
            </span>
            <div className="w-7 h-7 rounded-md bg-[#B8860B] flex items-center justify-center text-white">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-white lining-nums tabular-nums">
            {formatPrice(revenueAllTime)}
          </p>
        </div>

        <Link
          href={pendingOrdersCount > 0 ? `${PATHS.admin.orders}?status=PLACED` : PATHS.admin.orders}
          className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg hover:border-[#B8860B] dark:hover:border-[#B8860B] transition-colors group focus-ring space-y-2"
        >
          <div className="flex items-center justify-between text-[#7A694F] dark:text-neutral-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">
              Orders
            </span>
            <div className="w-7 h-7 rounded-md bg-[#F8EED3] dark:bg-[#C59B27]/15 border border-[#DEC99C] dark:border-[#C59B27]/30 flex items-center justify-center text-[#8C6205] dark:text-[#E5C158]">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 lining-nums tabular-nums">
            <p className="text-2xl font-bold text-[#231C10] dark:text-neutral-100">{totalOrders}</p>
            {pendingOrdersCount > 0 && (
              <span className="text-xs font-semibold text-[#8C6205] dark:text-[#E5C158]">
                {pendingOrdersCount} pending
              </span>
            )}
          </div>
        </Link>

        <Link
          href={PATHS.admin.customers}
          className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg hover:border-[#B8860B] dark:hover:border-[#B8860B] transition-colors group focus-ring space-y-2"
        >
          <div className="flex items-center justify-between text-[#7A694F] dark:text-neutral-400">
            <span className="text-[11px] uppercase tracking-wider font-semibold">
              Customers
            </span>
            <div className="w-7 h-7 rounded-md bg-[#F8EED3] dark:bg-[#C59B27]/15 border border-[#DEC99C] dark:border-[#C59B27]/30 flex items-center justify-center text-[#8C6205] dark:text-[#E5C158]">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5 lining-nums tabular-nums">
            <p className="text-2xl font-bold text-[#231C10] dark:text-neutral-100">{totalCustomers}</p>
            <span className="text-xs text-[#7A694F] dark:text-neutral-400">
              {totalCustomers === 1 ? 'account' : 'accounts'}
            </span>
          </div>
        </Link>
      </div>

      {/* Main Grid: Orders & Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-bold text-[#231C10] dark:text-neutral-100">
              Recent Orders
            </h2>
            <Link
              href={PATHS.admin.orders}
              className="text-xs font-semibold text-[#8C6205] dark:text-[#E5C158] hover:text-[#7D5903] dark:hover:text-[#F0D57A] flex items-center gap-1 min-h-[40px] px-2 -mr-2 transition-colors focus-ring rounded-md"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-12 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg text-center text-xs text-[#7A694F] dark:text-neutral-400 space-y-2">
              <ShoppingBag className="w-6 h-6 mx-auto text-[#8C6205] dark:text-[#E5C158]" />
              <p className="font-medium text-[#231C10] dark:text-neutral-100">No orders yet</p>
            </div>
          ) : (
            <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg overflow-hidden">
              <div
                tabIndex={0}
                role="region"
                aria-label="Recent orders"
                className="overflow-x-auto focus-ring"
              >
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[#F5EFE0] dark:bg-neutral-800/70 text-[#4A3E2D] dark:text-neutral-300 border-b border-[#DEC99C] dark:border-neutral-800">
                    <tr>
                      <th scope="col" className="py-3 px-3 font-semibold">Order</th>
                      <th scope="col" className="py-3 px-3 font-semibold">Customer</th>
                      <th scope="col" className="py-3 px-3 font-semibold">Status</th>
                      <th scope="col" className="py-3 px-3 font-semibold">Payment</th>
                      <th scope="col" className="py-3 px-3 font-semibold text-right">Total</th>
                      <th scope="col" className="py-3 px-3 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DEC99C] dark:divide-neutral-800">
                    {recentOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#F5EFE0] dark:hover:bg-neutral-800/50 transition-colors">
                        <td className="py-2 px-3 font-mono font-medium text-[#231C10] dark:text-neutral-100 whitespace-nowrap lining-nums tabular-nums">
                          <Link
                            href={PATHS.admin.orderDetail(ord.id)}
                            className="min-h-[40px] inline-flex flex-col justify-center hover:underline hover:text-[#8C6205] dark:hover:text-[#E5C158] focus-ring rounded-sm"
                          >
                            <span>{ord.orderNumber}</span>
                            <span className="block text-[10px] text-[#7A694F] dark:text-neutral-400 font-sans font-normal">
                              {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                              })}
                            </span>
                          </Link>
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-[#231C10] dark:text-neutral-100 truncate max-w-[140px]">
                            {ord.customerName}
                          </p>
                          <p className="text-[11px] text-[#7A694F] dark:text-neutral-400 lining-nums tabular-nums">
                            {ord._count.items} {ord._count.items === 1 ? 'item' : 'items'}
                          </p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] rounded-md font-medium border ${getOrderStatusBadge(
                              ord.status
                            )}`}
                          >
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] rounded-md font-medium border ${getPaymentStatusBadge(
                              ord.paymentStatus
                            )}`}
                          >
                            {ord.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-[#231C10] dark:text-neutral-100 whitespace-nowrap lining-nums tabular-nums">
                          {formatPrice(ord.total)}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <Link
                            href={PATHS.admin.orderDetail(ord.id)}
                            className="min-h-[36px] inline-flex items-center px-3 py-1.5 text-[#8C6205] dark:text-[#E5C158] hover:bg-[#F8EED3] dark:hover:bg-[#3A2B0A]/60 rounded-md font-medium transition-colors focus-ring"
                          >
                            Manage
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Operational Sidebar */}
        <div className="space-y-5">
          <div className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#231C10] dark:text-neutral-100 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Low Stock</span>
              </h2>
              <Link
                href={PATHS.admin.products}
                className="min-h-[36px] inline-flex items-center px-2 -mr-2 text-xs text-[#8C6205] dark:text-[#E5C158] hover:underline font-medium focus-ring rounded-md"
              >
                Paintings
              </Link>
            </div>

            {lowStockVariants.length === 0 ? (
              <p className="text-xs text-[#7A694F] dark:text-neutral-400">
                All artworks have sufficient stock.
              </p>
            ) : (
              <div className="space-y-2 text-xs">
                {lowStockVariants.map((v) => (
                  <div
                    key={v.id}
                    className="p-2.5 bg-[#F5EFE0] dark:bg-neutral-800/60 border border-[#DEC99C] dark:border-neutral-800 rounded-md flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-[#231C10] dark:text-neutral-100 truncate">{v.product.title}</p>
                      <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">
                        {v.size} {v.frame ? `• ${v.frame}` : ''}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-md font-semibold shrink-0 border lining-nums tabular-nums ${
                        v.stock === 0
                          ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60'
                          : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60'
                      }`}
                    >
                      {v.stock === 0 ? 'Out' : `${v.stock} left`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-5 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#231C10] dark:text-neutral-100 flex items-center gap-1.5">
                <MailQuestion className="w-4 h-4 text-[#8C6205] dark:text-[#E5C158]" />
                <span>Inquiries</span>
              </h2>
              {inquiriesCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#9E7205] text-white lining-nums tabular-nums">
                  {inquiriesCount} new
                </span>
              )}
            </div>

            <p className="text-xs text-[#4A3E2D] dark:text-neutral-400 lining-nums tabular-nums">
              {inquiriesCount === 0
                ? 'No open inquiries.'
                : 'Awaiting reply.'}
            </p>

            <Link
              href={PATHS.admin.enquiries}
              className="btn-secondary text-xs py-2 px-3 w-full flex items-center justify-center gap-1.5"
            >
              <span>View Inquiries</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="p-4 bg-[#F5EFE0] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg text-xs space-y-2 lining-nums tabular-nums">
            <p className="font-semibold text-[#231C10] dark:text-neutral-100 text-[11px] uppercase tracking-wider">
              Overview
            </p>
            <div className="flex justify-between text-[#4A3E2D] dark:text-neutral-400">
              <span>Catalog:</span>
              <span className="font-semibold text-[#231C10] dark:text-neutral-100">{totalProducts} paintings</span>
            </div>
            <div className="flex justify-between text-[#4A3E2D] dark:text-neutral-400">
              <span>Registered Accounts:</span>
              <span className="font-semibold text-[#231C10] dark:text-neutral-100">{totalCustomers} accounts</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

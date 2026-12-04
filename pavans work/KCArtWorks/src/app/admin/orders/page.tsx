import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { Prisma, OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS, buildQueryString } from '@/lib/paths';
import { ChevronLeft, ChevronRight, Search, ShoppingBag, X } from 'lucide-react';

interface OrdersPageProps {
  searchParams: Promise<{
    status?: string;
    paymentStatus?: string;
    paymentMethod?: string;
    search?: string;
    page?: string;
  }>;
}

export default async function AdminOrdersPage({ searchParams }: OrdersPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { status, paymentStatus, paymentMethod, search, page } = await searchParams;
  const trimmedSearch = search?.trim() || undefined;
  const parsedPage = Number.parseInt(page || '1', 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const pageSize = 20;

  const validStatus =
    status && Object.values(OrderStatus).includes(status as OrderStatus)
      ? (status as OrderStatus)
      : undefined;
  const validPaymentStatus =
    paymentStatus && Object.values(PaymentStatus).includes(paymentStatus as PaymentStatus)
      ? (paymentStatus as PaymentStatus)
      : undefined;
  const validPaymentMethod =
    paymentMethod && Object.values(PaymentMethod).includes(paymentMethod as PaymentMethod)
      ? (paymentMethod as PaymentMethod)
      : undefined;

  const where: Prisma.OrderWhereInput = {};
  if (validStatus) {
    where.status = validStatus;
  }
  if (validPaymentStatus) {
    where.paymentStatus = validPaymentStatus;
  }
  if (validPaymentMethod) {
    where.paymentMethod = validPaymentMethod;
  }
  if (trimmedSearch) {
    where.OR = [
      { orderNumber: { contains: trimmedSearch, mode: 'insensitive' } },
      { customerName: { contains: trimmedSearch, mode: 'insensitive' } },
      { customerPhone: { contains: trimmedSearch, mode: 'insensitive' } },
      { customerEmail: { contains: trimmedSearch, mode: 'insensitive' } },
    ];
  }

  const orderSelect = {
    id: true,
    orderNumber: true,
    createdAt: true,
    customerName: true,
    customerPhone: true,
    status: true,
    paymentStatus: true,
    paymentMethod: true,
    total: true,
    items: {
      select: {
        titleSnapshot: true,
      },
    },
  } as const;

  let totalCount: number;
  let orders: Array<{
    id: string;
    orderNumber: string;
    createdAt: Date;
    customerName: string;
    customerPhone: string;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    paymentMethod: PaymentMethod;
    total: number;
    items: Array<{ titleSnapshot: string }>;
  }>;

  if (requestedPage === 1) {
    [totalCount, orders] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.findMany({
        where,
        select: orderSelect,
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: pageSize,
      }),
    ]);
  } else {
    totalCount = await prisma.order.count({ where });
    const clampedPage = Math.min(requestedPage, Math.max(1, Math.ceil(totalCount / pageSize)));
    orders = await prisma.order.findMany({
      where,
      select: orderSelect,
      orderBy: { createdAt: 'desc' },
      skip: (clampedPage - 1) * pageSize,
      take: pageSize,
    });
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const createFilterHref = (overrides: {
    status?: string;
    search?: string;
    page?: number;
  }) => {
    const nextStatus = 'status' in overrides ? overrides.status : validStatus;
    const nextSearch = 'search' in overrides ? overrides.search : trimmedSearch;
    const nextPage = overrides.page;
    return `${PATHS.admin.orders}${buildQueryString({
      status: nextStatus,
      paymentStatus: validPaymentStatus,
      paymentMethod: validPaymentMethod,
      search: nextSearch,
      page: nextPage && nextPage > 1 ? nextPage : undefined,
    })}`;
  };

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="border-b border-[#DEC99C] dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100 lining-nums tabular-nums">
          Orders &amp; Shipments ({totalCount})
        </h1>
      </div>

      {/* Filter Tabs / Search */}
      <div className="bg-[#FFFDF8] dark:bg-neutral-900 p-4 border border-[#DEC99C] dark:border-neutral-800 rounded-lg flex flex-col lg:flex-row lg:items-center gap-3">
        <search className="flex-1">
          <form className="flex gap-2" method="GET" action={PATHS.admin.orders}>
            <div className="relative flex-1">
              <label htmlFor="orders-search" className="sr-only">
                Search orders by order number, customer name, or phone
              </label>
              <Search className="w-3.5 h-3.5 text-[#7A694F] dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                key={trimmedSearch || 'empty'}
                id="orders-search"
                type="search"
                name="search"
                defaultValue={trimmedSearch || ''}
                placeholder="Search by order number, customer name, or phone..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus:border-[#9E7205] dark:focus:border-[#B8860B] focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
              />
            </div>
            {validStatus && <input type="hidden" name="status" value={validStatus} />}
            {validPaymentStatus && <input type="hidden" name="paymentStatus" value={validPaymentStatus} />}
            {validPaymentMethod && <input type="hidden" name="paymentMethod" value={validPaymentMethod} />}
            <button type="submit" className="btn-secondary text-xs py-2 px-4 shrink-0">
              Search
            </button>
            {trimmedSearch && (
              <Link
                href={createFilterHref({ search: undefined, page: undefined })}
                className="btn-secondary text-xs py-2 px-3 shrink-0 inline-flex items-center gap-1 text-[#4A3E2D] dark:text-neutral-300 hover:text-[#231C10] dark:hover:text-white"
                aria-label="Clear order search"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear</span>
              </Link>
            )}
          </form>
        </search>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {['ALL', 'PLACED', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'].map((st) => {
            const active = (st === 'ALL' && !validStatus) || validStatus === st;
            const href = createFilterHref({
              status: st === 'ALL' ? undefined : st,
              page: undefined,
            });

            return (
              <Link
                key={st}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md border transition-colors focus-ring ${
                  active
                    ? 'bg-[#9E7205] text-white border-[#9E7205] font-semibold'
                    : 'bg-[#FFFDF8] dark:bg-neutral-800 text-[#4A3E2D] dark:text-neutral-300 border-[#DEC99C] dark:border-neutral-700 hover:bg-[#F5EFE0] dark:hover:bg-neutral-700 hover:text-[#231C10] dark:hover:text-white'
                }`}
              >
                {st}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Orders and shipments table"
          className="overflow-x-auto focus-ring"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F5EFE0] dark:bg-neutral-800/70 border-b border-[#DEC99C] dark:border-neutral-800 text-[#4A3E2D] dark:text-neutral-300 font-semibold">
                <th scope="col" className="py-3 px-3">Order Number</th>
                <th scope="col" className="py-3 px-3">Date</th>
                <th scope="col" className="py-3 px-3">Customer</th>
                <th scope="col" className="py-3 px-3">Items</th>
                <th scope="col" className="py-3 px-3">Status</th>
                <th scope="col" className="py-3 px-3">Payment</th>
                <th scope="col" className="py-3 px-3 text-right">Total</th>
                <th scope="col" className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEC99C] dark:divide-neutral-800">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#7A694F] dark:text-neutral-400">
                    <ShoppingBag className="w-6 h-6 mx-auto mb-2 text-[#8C6205] dark:text-[#E5C158]" />
                    <p className="font-medium text-[#231C10] dark:text-neutral-100">No orders found</p>
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#F5EFE0] dark:hover:bg-neutral-800/50 transition-colors">
                    <td className="py-3 px-3 font-mono font-semibold text-[#231C10] dark:text-neutral-100 whitespace-nowrap">
                      <Link
                        href={PATHS.admin.orderDetail(ord.id)}
                        className="hover:text-[#8C6205] dark:hover:text-[#E5C158] hover:underline"
                      >
                        {ord.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 px-3 text-[#4A3E2D] dark:text-neutral-300 whitespace-nowrap">
                      {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#231C10] dark:text-neutral-100">{ord.customerName}</p>
                      <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">{ord.customerPhone}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-medium text-[#231C10] dark:text-neutral-100">
                        {ord.items.length} item{ord.items.length > 1 ? 's' : ''}
                      </p>
                      <p className="text-[11px] text-[#7A694F] dark:text-neutral-400 truncate max-w-xs">
                        {ord.items.map((i) => i.titleSnapshot).join(', ')}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] uppercase font-mono font-semibold rounded-md border ${
                          ord.status === 'DELIVERED'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60'
                            : ord.status === 'SHIPPED'
                            ? 'bg-[#F8EED3] text-[#8C6205] border-[#DEC99C] dark:bg-[#C59B27]/15 dark:text-[#F0D57A] dark:border-[#C59B27]/30'
                            : ord.status === 'CONFIRMED' || ord.status === 'PACKED'
                            ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60'
                            : ord.status === 'CANCELLED'
                            ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60'
                            : 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] uppercase font-mono font-semibold rounded-md border ${
                          ord.paymentStatus === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60'
                            : ord.paymentStatus === 'REFUNDED'
                            ? 'bg-[#F5EFE0] text-[#8C6205] border-[#DEC99C] dark:bg-neutral-800 dark:text-[#F0D57A] dark:border-neutral-700'
                            : ord.paymentStatus === 'FAILED'
                            ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60'
                            : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60'
                        }`}
                      >
                        {ord.paymentStatus} ({ord.paymentMethod})
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-medium text-[#231C10] dark:text-neutral-100 whitespace-nowrap">
                      {formatPrice(ord.total)}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <Link
                        href={PATHS.admin.orderDetail(ord.id)}
                        className="btn-secondary !min-h-[36px] text-xs py-1.5 px-3"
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

      {totalPages > 1 && (
        <div className="pt-4 border-t border-[#DEC99C] dark:border-neutral-800 flex items-center justify-between text-xs">
          {currentPage > 1 ? (
            <Link
              href={createFilterHref({ page: currentPage - 1 })}
              className="flex items-center gap-1.5 px-4 py-2.5 border border-[#DEC99C] dark:border-neutral-700 bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 hover:bg-[#F5EFE0] dark:hover:bg-neutral-800 hover:border-[#B8860B] rounded-md transition-colors min-h-[44px] focus-ring"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="flex items-center gap-1.5 px-4 py-2.5 border border-[#E8DAC0] dark:border-neutral-800 text-[#7A694F] dark:text-neutral-600 rounded-md min-h-[44px] select-none"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </span>
          )}

          <span className="text-[#4A3E2D] dark:text-neutral-400 dark:[&>span]:text-neutral-100 font-medium lining-nums tabular-nums">
            Page <span className="font-semibold text-[#231C10]">{currentPage}</span> of{' '}
            <span className="font-semibold text-[#231C10]">{totalPages}</span>
          </span>

          {currentPage < totalPages ? (
            <Link
              href={createFilterHref({ page: currentPage + 1 })}
              className="flex items-center gap-1.5 px-4 py-2.5 border border-[#DEC99C] dark:border-neutral-700 bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 hover:bg-[#F5EFE0] dark:hover:bg-neutral-800 hover:border-[#B8860B] rounded-md transition-colors min-h-[44px] focus-ring"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="flex items-center gap-1.5 px-4 py-2.5 border border-[#E8DAC0] dark:border-neutral-800 text-[#7A694F] dark:text-neutral-600 rounded-md min-h-[44px] select-none"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </span>
          )}
        </div>
      )}
    </div>
  );
}

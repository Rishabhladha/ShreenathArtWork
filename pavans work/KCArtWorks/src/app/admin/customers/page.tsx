import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS, buildQueryString } from '@/lib/paths';
import { AdminCustomerToggle } from '@/components/admin/AdminCustomerToggle';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CustomersPageProps {
  searchParams: Promise<{
    page?: string;
  }>;
}

export default async function AdminCustomersPage({ searchParams }: CustomersPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { page } = await searchParams;
  const parsedPage = Number.parseInt(page || '1', 10);
  const requestedPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;
  const pageSize = 20;

  const customerSelect = {
    id: true,
    name: true,
    email: true,
    phone: true,
    createdAt: true,
    isActive: true,
    orders: {
      where: { paymentStatus: 'PAID' as const },
      select: { total: true },
    },
    _count: { select: { orders: true } },
  };

  let totalCount: number;
  let customers: Array<{
    id: string;
    name: string | null;
    email: string;
    phone: string | null;
    createdAt: Date;
    isActive: boolean;
    orders: Array<{ total: number }>;
    _count: { orders: number };
  }>;

  if (requestedPage === 1) {
    [totalCount, customers] = await Promise.all([
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.user.findMany({
        where: { role: 'CUSTOMER' },
        orderBy: { createdAt: 'desc' },
        select: customerSelect,
        skip: 0,
        take: pageSize,
      }),
    ]);
  } else {
    totalCount = await prisma.user.count({ where: { role: 'CUSTOMER' } });
    const clampedPage = Math.min(requestedPage, Math.max(1, Math.ceil(totalCount / pageSize)));
    customers = await prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      orderBy: { createdAt: 'desc' },
      select: customerSelect,
      skip: (clampedPage - 1) * pageSize,
      take: pageSize,
    });
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  const createPageHref = (targetPage: number) =>
    `${PATHS.admin.customers}${buildQueryString({
      page: targetPage > 1 ? targetPage : undefined,
    })}`;

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="border-b border-[#DEC99C] dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100 lining-nums tabular-nums">
          Registered Customers ({totalCount})
        </h1>
      </div>

      <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Registered customers table"
          className="overflow-x-auto focus-ring"
        >
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#F5EFE0] dark:bg-neutral-800/70 text-[#4A3E2D] dark:text-neutral-300 border-b border-[#DEC99C] dark:border-neutral-800">
              <tr>
                <th scope="col" className="py-3 px-3 font-semibold">Customer</th>
                <th scope="col" className="py-3 px-3 font-semibold">Phone</th>
                <th scope="col" className="py-3 px-3 font-semibold">Registered</th>
                <th scope="col" className="py-3 px-3 font-semibold text-center">Orders</th>
                <th scope="col" className="py-3 px-3 font-semibold text-right">Lifetime Spend</th>
                <th scope="col" className="py-3 px-3 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEC99C] dark:divide-neutral-800">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-[#7A694F] dark:text-neutral-400">
                    No registered customers yet.
                  </td>
                </tr>
              ) : (
                customers.map((c) => {
                  const lifetimeSpend = c.orders.reduce((acc, o) => acc + o.total, 0);

                  return (
                    <tr key={c.id} className="hover:bg-[#F5EFE0] dark:hover:bg-neutral-800/50 transition-colors">
                      <td className="py-3 px-3">
                        <p className="font-medium text-[#231C10] dark:text-neutral-100">{c.name || 'Customer'}</p>
                        <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">{c.email}</p>
                      </td>
                      <td className="py-3 px-3 text-[#4A3E2D] dark:text-neutral-300 whitespace-nowrap">{c.phone || 'N/A'}</td>
                      <td className="py-3 px-3 text-[#7A694F] dark:text-neutral-400 whitespace-nowrap">
                        {new Date(c.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-3 text-center text-[#4A3E2D] dark:text-neutral-300">
                        {c._count.orders}
                      </td>
                      <td className="py-3 px-3 text-right font-medium text-[#231C10] dark:text-neutral-100 whitespace-nowrap">
                        {formatPrice(lifetimeSpend)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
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

      {totalPages > 1 && (
        <div className="pt-4 border-t border-[#DEC99C] dark:border-neutral-800 flex items-center justify-between text-xs">
          {currentPage > 1 ? (
            <Link
              href={createPageHref(currentPage - 1)}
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
              href={createPageHref(currentPage + 1)}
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

import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { PATHS } from '@/lib/paths';
import { AuditDetailCell, formatAuditEntry } from '@/components/admin/AuditFormatters';
import {
  Search,
  History,
  Palette,
  ShoppingBag,
  Lock,
} from 'lucide-react';

interface AuditLogPageProps {
  searchParams: Promise<{
    entity?: string;
    search?: string;
  }>;
}

export default async function AdminAuditLogPage({ searchParams }: AuditLogPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { entity, search } = await searchParams;

  const where: Prisma.AuditLogWhereInput = {};
  if (entity && entity !== 'ALL') {
    where.entity = { equals: entity, mode: 'insensitive' };
  }
  if (search && search.trim()) {
    const s = search.trim();
    where.OR = [
      { adminEmail: { contains: s, mode: 'insensitive' } },
      { action: { contains: s, mode: 'insensitive' } },
      { details: { contains: s, mode: 'insensitive' } },
      { entityId: { contains: s, mode: 'insensitive' } },
    ];
  }

  // Fetch audit records and statistical aggregates in parallel (single groupBy scan)
  const [logs, groupedStats] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.auditLog.groupBy({
      by: ['entity', 'action'],
      _count: { _all: true },
    }),
  ]);

  let totalCount = 0;
  let productCount = 0;
  let orderCount = 0;
  let securityCount = 0;

  for (const row of groupedStats) {
    const count = row._count._all;
    totalCount += count;
    const entityLower = row.entity.toLowerCase();
    const actionUpper = row.action.toUpperCase();
    if (entityLower === 'product') productCount += count;
    if (entityLower === 'order') orderCount += count;
    if (
      entityLower === 'user' ||
      entityLower === 'customer' ||
      entityLower === 'auth' ||
      actionUpper.includes('PASSWORD') ||
      actionUpper.includes('EMAIL')
    ) {
      securityCount += count;
    }
  }

  const entityFilters = [
    { key: 'ALL', label: 'All Activities' },
    { key: 'Product', label: 'Paintings' },
    { key: 'ProductVariant', label: 'Stock' },
    { key: 'Order', label: 'Orders' },
    { key: 'Coupon', label: 'Coupons' },
    { key: 'Category', label: 'Categories' },
    { key: 'User', label: 'Patrons & Auth' },
    { key: 'SiteSettings', label: 'Settings' },
  ];

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="border-b border-[#DEC99C] dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100">
          Audit Log
        </h1>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#7A694F] dark:text-neutral-400">Total Events</span>
            <History className="w-4 h-4 text-[#8C6205] dark:text-[#E5C158]" />
          </div>
          <p className="text-xl font-bold text-[#231C10] dark:text-neutral-100 mt-1 lining-nums tabular-nums">{totalCount}</p>
        </div>

        <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#7A694F] dark:text-neutral-400">Artwork Edits</span>
            <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-[#231C10] dark:text-neutral-100 mt-1 lining-nums tabular-nums">{productCount}</p>
        </div>

        <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#7A694F] dark:text-neutral-400">Order Updates</span>
            <ShoppingBag className="w-4 h-4 text-[#8C6205] dark:text-[#E5C158]" />
          </div>
          <p className="text-xl font-bold text-[#231C10] dark:text-neutral-100 mt-1 lining-nums tabular-nums">{orderCount}</p>
        </div>

        <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 p-4 rounded-lg">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[#7A694F] dark:text-neutral-400">Security &amp; Auth</span>
            <Lock className="w-4 h-4 text-red-600 dark:text-red-400" />
          </div>
          <p className="text-xl font-bold text-[#231C10] dark:text-neutral-100 mt-1 lining-nums tabular-nums">{securityCount}</p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-[#FFFDF8] dark:bg-neutral-900 p-4 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3">
        <search>
          <form className="flex flex-wrap sm:flex-nowrap gap-2" method="GET" action={PATHS.admin.auditLog}>
            <div className="relative flex-1 min-w-[200px]">
              <label htmlFor="audit-search" className="sr-only">
                Search audit trail by administrator email, title, SKU, order number, or action
              </label>
              <Search className="w-3.5 h-3.5 text-[#7A694F] dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="audit-search"
                type="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search by admin email, title, SKU, order number, or action..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus:border-[#9E7205] dark:focus:border-[#B8860B] focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
              />
            </div>
            {entity && <input type="hidden" name="entity" value={entity} />}
            <button
              type="submit"
              className="btn-primary text-xs py-2 px-4 shrink-0"
            >
              Search
            </button>
            {(search || entity) && (
              <Link
                href={PATHS.admin.auditLog}
                className="btn-secondary text-xs py-2 px-3 shrink-0"
              >
                Clear
              </Link>
            )}
          </form>
        </search>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#DEC99C] dark:border-neutral-800">
          {entityFilters.map((f) => {
            const isActive = (f.key === 'ALL' && (!entity || entity === 'ALL')) || entity === f.key;
            const href =
              f.key === 'ALL'
                ? PATHS.admin.auditLog
                : `${PATHS.admin.auditLog}?entity=${encodeURIComponent(f.key)}${
                    search ? `&search=${encodeURIComponent(search)}` : ''
                  }`;
            return (
              <Link
                key={f.key}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[36px] inline-flex items-center px-2.5 py-1 text-xs rounded-md border transition-colors focus-ring ${
                  isActive
                    ? 'bg-[#9E7205] text-white border-[#9E7205] font-semibold'
                    : 'bg-[#FFFDF8] dark:bg-neutral-800 text-[#4A3E2D] dark:text-neutral-300 border-[#DEC99C] dark:border-neutral-700 hover:bg-[#F5EFE0] dark:hover:bg-neutral-700 hover:text-[#231C10] dark:hover:text-white'
                }`}
              >
                {f.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F5EFE0] dark:bg-neutral-800/70 border-b border-[#DEC99C] dark:border-neutral-800 flex items-center justify-between text-xs text-[#4A3E2D] dark:text-neutral-400">
          <span>
            Showing <strong className="text-[#231C10] dark:text-neutral-100">{logs.length}</strong> entries
          </span>
        </div>

        <div
          tabIndex={0}
          role="region"
          aria-label="Management audit trail table"
          className="overflow-x-auto focus-ring"
        >
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#FFFDF8] dark:bg-neutral-900 text-[#4A3E2D] dark:text-neutral-300 border-b border-[#DEC99C] dark:border-neutral-800">
              <tr>
                <th scope="col" className="py-3 px-4 font-semibold w-40">Timestamp</th>
                <th scope="col" className="py-3 px-3 font-semibold w-48">Administrator</th>
                <th scope="col" className="py-3 px-3 font-semibold w-36">Action</th>
                <th scope="col" className="py-3 px-4 font-semibold">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DEC99C] dark:divide-neutral-800">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-14 text-center">
                    <History className="w-8 h-8 text-[#8C6205] dark:text-[#E5C158] mx-auto mb-2" />
                    <p className="text-sm font-semibold text-[#231C10] dark:text-neutral-100">
                      No matching audit entries
                    </p>
                    <Link
                      href={PATHS.admin.auditLog}
                      className="btn-primary inline-flex mt-3 text-xs py-1.5 px-4"
                    >
                      Reset Filters
                    </Link>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const formatted = formatAuditEntry(
                    log.entity,
                    log.entityId,
                    log.action,
                    log.details
                  );

                  return (
                    <tr key={log.id} className="hover:bg-[#F5EFE0] dark:hover:bg-neutral-800/50 transition-colors">
                      <td className="py-3.5 px-4 text-[#7A694F] dark:text-neutral-400 whitespace-nowrap align-top">
                        <p className="font-medium text-[#231C10] dark:text-neutral-100">
                          {new Date(log.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                        <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">
                          {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </p>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-[#F8EED3] dark:bg-[#C59B27]/15 border border-[#DEC99C] dark:border-[#C59B27]/30 text-[#8C6205] dark:text-[#F0D57A] flex items-center justify-center text-[10px] font-bold shrink-0">
                            {log.adminEmail.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-medium text-[#231C10] dark:text-neutral-100 block truncate max-w-[150px]" title={log.adminEmail}>
                              {log.adminEmail}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-md text-[10px] font-semibold border ${formatted.actionBadge.colorClass}`}
                        >
                          {formatted.actionBadge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 align-top">
                        <AuditDetailCell
                          entity={log.entity}
                          entityId={log.entityId}
                          action={log.action}
                          detailsRaw={log.details}
                        />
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

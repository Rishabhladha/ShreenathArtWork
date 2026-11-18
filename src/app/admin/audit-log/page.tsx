import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { PATHS } from '@/lib/paths';
import { AuditDetailCell, formatAuditEntry } from '@/components/admin/AuditFormatters';
import { StatCard } from '@/components/admin/StatCard';
import {
  ShieldCheck,
  Search,
  Filter,
  History,
  User,
  Palette,
  ShoppingBag,
  Warehouse,
  Tag,
  Sliders,
  CheckCircle2,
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

  const where: any = {};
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

  const [logs, totalCount, productCount, orderCount, securityCount] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.auditLog.count(),
    prisma.auditLog.count({ where: { entity: { equals: 'Product', mode: 'insensitive' } } }),
    prisma.auditLog.count({ where: { entity: { equals: 'Order', mode: 'insensitive' } } }),
    prisma.auditLog.count({
      where: {
        OR: [
          { entity: { in: ['User', 'Customer', 'Auth'], mode: 'insensitive' } },
          { action: { contains: 'PASSWORD', mode: 'insensitive' } },
          { action: { contains: 'EMAIL', mode: 'insensitive' } },
        ],
      },
    }),
  ]);

  const entityFilters = [
    { key: 'ALL', label: 'All Activities' },
    { key: 'Product', label: 'Paintings' },
    { key: 'Order', label: 'Orders' },
    { key: 'Inventory', label: 'Inventory' },
    { key: 'Coupon', label: 'Coupons' },
    { key: 'Category', label: 'Categories' },
    { key: 'User', label: 'Patrons & Auth' },
    { key: 'Settings', label: 'Settings' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-blue-600" />
            <span>Management Audit Trail</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enterprise traceability record documenting all administrator modifications, pricing edits, order status advances, inventory counts, and authentication lifecycle events.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Logged Events"
          value={totalCount}
          sublabel="Lifetime system actions"
          icon={History}
          accent="#2563EB"
        />
        <StatCard
          label="Artwork Edits"
          value={productCount}
          sublabel="Paintings created/updated"
          icon={Palette}
          accent="#10B981"
        />
        <StatCard
          label="Order Transitions"
          value={orderCount}
          sublabel="Fulfillments & shipments"
          icon={ShoppingBag}
          accent="#8B5CF6"
        />
        <StatCard
          label="Security & Auth"
          value={securityCount}
          sublabel="Verifications & resets"
          icon={Lock}
          accent="#EF4444"
        />
      </div>

      {/* Filter & Search Toolbar (FundsRoom style) */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <form className="flex-1 flex gap-2" method="GET" action={PATHS.admin.auditLog}>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search audit trail by administrator email, title, SKU, order number, or action..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-800 outline-none"
              />
            </div>
            {entity && <input type="hidden" name="entity" value={entity} />}
            <button
              type="submit"
              className="px-4 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-2xs"
            >
              Search
            </button>
            {(search || entity) && (
              <Link
                href={PATHS.admin.auditLog}
                className="px-3 py-1.5 border border-slate-200 bg-slate-50 text-xs text-slate-600 rounded-lg hover:bg-slate-100 transition-colors flex items-center"
              >
                Clear
              </Link>
            )}
          </form>
        </div>

        {/* Entity Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          <span className="text-[11px] text-slate-400 mr-1 flex items-center gap-1 font-mono">
            <Filter className="w-3 h-3" />
            <span>Filter:</span>
          </span>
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
                className={`px-3 py-1 text-xs rounded-full font-mono font-semibold transition-colors ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {f.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500 font-mono">
          <span>
            Showing <strong className="text-slate-900">{logs.length}</strong> recorded administrative activities
          </span>
          {entity && entity !== 'ALL' && (
            <span className="text-[11px] bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full font-bold">
              Filtered: {entity}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-semibold w-40">Timestamp</th>
                <th className="py-3 px-3 font-semibold w-48">Administrator</th>
                <th className="py-3 px-3 font-semibold w-36">Action</th>
                <th className="py-3 px-4 font-semibold">Activity Summary & Record Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-14 text-center">
                    <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold text-sm text-slate-900">
                      No administrative actions found
                    </p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      No audit events matched your search or entity criteria. Try clearing your filters.
                    </p>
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
                    <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Timestamp */}
                      <td className="py-3.5 px-4 font-mono text-slate-500 whitespace-nowrap align-top">
                        <p className="font-medium text-slate-900">
                          {new Date(log.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </p>
                      </td>

                      {/* Admin User */}
                      <td className="py-3.5 px-3 align-top">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[10px] font-bold shrink-0 font-mono">
                            {log.adminEmail.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 block truncate max-w-[150px]" title={log.adminEmail}>
                              {log.adminEmail}
                            </span>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              Staff Operator
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Action Badge */}
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border ${formatted.actionBadge.colorClass}`}
                        >
                          {formatted.actionBadge.label}
                        </span>
                      </td>

                      {/* Rich Details */}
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

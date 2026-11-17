import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Prisma } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { PATHS } from '@/lib/paths';
import { AuditDetailCell, formatAuditEntry } from '@/components/admin/AuditFormatters';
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

  // Fetch audit records and statistical aggregates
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
    <div className="space-y-6 max-w-6xl">
      {/* Title Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
              Management Audit Trail
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Immutable Log
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Enterprise traceability record documenting all administrator modifications, pricing edits, order status advances, inventory counts, and authentication lifecycle events.
          </p>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="admin-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Total Logged Events</span>
            <History className="w-4 h-4 text-[#D4AF37]" />
          </div>
          <p className="text-xl font-bold text-[#0F172A] mt-1">{totalCount}</p>
          <span className="text-[10px] text-slate-400">Lifetime system actions</span>
        </div>

        <div className="admin-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Artwork Edits</span>
            <Palette className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-[#0F172A] mt-1">{productCount}</p>
          <span className="text-[10px] text-slate-400">Paintings created/updated</span>
        </div>

        <div className="admin-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Order Transitions</span>
            <ShoppingBag className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-bold text-[#0F172A] mt-1">{orderCount}</p>
          <span className="text-[10px] text-slate-400">Fulfillments & shipments</span>
        </div>

        <div className="admin-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500">Security & Auth</span>
            <Lock className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-xl font-bold text-[#0F172A] mt-1">{securityCount}</p>
          <span className="text-[10px] text-slate-400">Verifications & resets</span>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="admin-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <form className="flex-1 flex gap-2" method="GET" action={PATHS.admin.auditLog}>
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search audit trail by administrator email, title, SKU, order number, or action..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:outline-none focus:bg-white focus:border-[#D4AF37] text-[#0F172A] transition-colors"
              />
            </div>
            {entity && <input type="hidden" name="entity" value={entity} />}
            <button
              type="submit"
              className="admin-btn-primary text-xs py-2 px-4"
            >
              Search
            </button>
            {(search || entity) && (
              <Link
                href={PATHS.admin.auditLog}
                className="admin-btn-secondary text-xs py-2 px-3 flex items-center"
              >
                Clear
              </Link>
            )}
          </form>
        </div>

        {/* Entity Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F1F5F9]">
          <span className="text-[11px] text-slate-400 mr-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            <span>Filter by:</span>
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
                className={`px-2.5 py-1 text-xs rounded-md border transition-colors ${
                  isActive
                    ? 'bg-[#0B132B] text-white border-[#0B132B] font-semibold shadow-xs'
                    : 'bg-white text-slate-600 border-[#E2E8F0] hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                {f.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="admin-card overflow-hidden">
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-[#0F172A]">{logs.length}</strong> recorded administrative activities
          </span>
          {entity && entity !== 'ALL' && (
            <span className="text-[11px] bg-slate-100 text-[#0F172A] border border-slate-200 px-2 py-0.5 rounded-xs font-mono font-semibold">
              Filtered: {entity}
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-[#F8FAFC] text-slate-500 border-b border-[#E2E8F0] font-semibold text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-semibold w-40">Timestamp</th>
                <th className="py-3 px-3 font-semibold w-48">Administrator</th>
                <th className="py-3 px-3 font-semibold w-36">Action</th>
                <th className="py-3 px-4 font-semibold">Activity Summary & Record Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-14 text-center">
                    <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="font-serif text-sm font-semibold text-[#0F172A]">
                      No administrative actions found
                    </p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                      No audit events matched your search or entity criteria. Try clearing your filters.
                    </p>
                    <Link
                      href={PATHS.admin.auditLog}
                      className="inline-block mt-3 px-3 py-1.5 text-xs admin-btn-primary"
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
                    <tr key={log.id} className="hover:bg-[#F8FAFC] transition-colors">
                      {/* Timestamp */}
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap align-top">
                        <p className="font-medium text-[#0F172A]">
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
                          <div className="w-6 h-6 rounded-full bg-[#0B132B] text-[#D4AF37] flex items-center justify-center text-[10px] font-bold shrink-0">
                            {log.adminEmail.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <span className="font-medium text-[#0F172A] block truncate max-w-[150px]" title={log.adminEmail}>
                              {log.adminEmail}
                            </span>
                            <span className="text-[10px] text-slate-400 block">
                              Staff Operator
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Action Badge */}
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-xs text-[10px] font-semibold border ${formatted.actionBadge.colorClass}`}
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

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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--edge)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-serif text-2xl font-bold text-[var(--ink-dark)]">
              Management Audit Trail
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              Immutable Log
            </span>
          </div>
          <p className="text-xs text-[var(--ink-soft)] mt-1">
            Enterprise traceability record documenting all administrator modifications, pricing edits, order status advances, inventory counts, and authentication lifecycle events.
          </p>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="stat-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--ink-soft)]">Total Logged Events</span>
            <History className="w-4 h-4 text-[var(--gold)]" />
          </div>
          <p className="text-xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">{totalCount}</p>
          <span className="text-[10px] text-[var(--ink-muted)]">Lifetime system actions</span>
        </div>

        <div className="stat-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--ink-soft)]">Artwork Edits</span>
            <Palette className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">{productCount}</p>
          <span className="text-[10px] text-[var(--ink-muted)]">Paintings created/updated</span>
        </div>

        <div className="stat-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--ink-soft)]">Order Transitions</span>
            <ShoppingBag className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <p className="text-xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">{orderCount}</p>
          <span className="text-[10px] text-[var(--ink-muted)]">Fulfillments & shipments</span>
        </div>

        <div className="stat-card p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--ink-soft)]">Security & Auth</span>
            <Lock className="w-4 h-4 text-rose-600 dark:text-rose-400" />
          </div>
          <p className="text-xl font-bold text-[var(--ink-dark)] mt-1 font-mono-data">{securityCount}</p>
          <span className="text-[10px] text-[var(--ink-muted)]">Verifications & resets</span>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          <form className="flex-1 flex gap-2" method="GET" action={PATHS.admin.auditLog}>
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search audit trail by administrator email, title, SKU, order number, or action..."
                className="field-input pl-8 py-2 text-xs"
              />
            </div>
            {entity && <input type="hidden" name="entity" value={entity} />}
            <button
              type="submit"
              className="btn btn-primary text-xs py-2 px-4"
            >
              Search
            </button>
            {(search || entity) && (
              <Link
                href={PATHS.admin.auditLog}
                className="btn btn-ghost text-xs py-2 px-3 flex items-center"
              >
                Clear
              </Link>
            )}
          </form>
        </div>

        {/* Entity Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--edge)]">
          <span className="text-[11px] text-[var(--ink-muted)] mr-1 flex items-center gap-1">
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
                    ? 'bg-[#0B132B] dark:bg-[#E5C158] text-white dark:text-[#0B132B] border-[#0B132B] dark:border-[#E5C158] font-semibold shadow-xs'
                    : 'bg-[var(--surface)] text-[var(--ink-soft)] border-[var(--edge)] hover:bg-[var(--surface-2)] hover:text-[var(--ink-dark)]'
                }`}
              >
                {f.label}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Audit Log Table with Visible Row & Column Gridlines */}
      <div className="ledger-table-container">
        <div className="px-4 py-2.5 bg-[var(--surface-2)] border-b border-[var(--edge)] flex items-center justify-between text-xs text-[var(--ink-soft)]">
          <span>
            Showing <strong className="text-[var(--ink-dark)]">{logs.length}</strong> recorded administrative activities
          </span>
          {entity && entity !== 'ALL' && (
            <span className="text-[11px] bg-[var(--surface)] text-[var(--ink-dark)] border border-[var(--edge)] px-2 py-0.5 rounded-xs font-mono font-semibold">
              Filtered: {entity}
            </span>
          )}
        </div>

        <table className="ledger-table">
          <thead>
            <tr>
              <th className="w-40">Timestamp</th>
              <th className="w-48">Administrator</th>
              <th className="w-36">Action</th>
              <th>Activity Summary & Record Details</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-14 text-center">
                  <History className="w-8 h-8 text-[var(--ink-muted)] mx-auto mb-2" />
                  <p className="font-serif text-sm font-semibold text-[var(--ink-dark)]">
                    No administrative actions found
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] mt-1 max-w-sm mx-auto">
                    No audit events matched your search or entity criteria. Try clearing your filters.
                  </p>
                  <Link
                    href={PATHS.admin.auditLog}
                    className="inline-block mt-3 px-3 py-1.5 text-xs btn btn-primary"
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
                  <tr key={log.id}>
                    {/* Timestamp */}
                    <td className="text-[var(--ink-soft)] whitespace-nowrap align-top">
                      <p className="font-medium text-[var(--ink-dark)] font-mono-data">
                        {new Date(log.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] font-mono-data">
                        {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </p>
                    </td>

                    {/* Admin User */}
                    <td className="align-top">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-[#0B132B] text-[#D4AF37] flex items-center justify-center text-[10px] font-bold shrink-0">
                          {log.adminEmail.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="font-medium text-[var(--ink-dark)] block truncate max-w-[150px]" title={log.adminEmail}>
                            {log.adminEmail}
                          </span>
                          <span className="text-[10px] text-[var(--ink-muted)] block">
                            Staff Operator
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Action Badge */}
                    <td className="align-top whitespace-nowrap">
                      <span
                        className={`stamp-badge ${formatted.actionBadge.colorClass}`}
                      >
                        {formatted.actionBadge.label}
                      </span>
                    </td>

                    {/* Rich Details */}
                    <td className="align-top">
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
  );
}

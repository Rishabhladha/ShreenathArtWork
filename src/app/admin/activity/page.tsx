import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatActivityMetadata } from '@/components/admin/AuditFormatters';
import { StatCard } from '@/components/admin/StatCard';
import { Activity, Eye, ShoppingBag, CreditCard, CheckCircle2, UserPlus, AlertCircle } from 'lucide-react';

export default async function AdminActivityPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const [
    events,
    viewsCount,
    cartsCount,
    checkoutsCount,
    ordersCount,
  ] = await Promise.all([
    prisma.activityEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { user: true },
    }),
    prisma.activityEvent.count({ where: { eventType: 'PRODUCT_VIEW' } }),
    prisma.activityEvent.count({ where: { eventType: 'ADD_TO_CART' } }),
    prisma.activityEvent.count({ where: { eventType: 'CHECKOUT_STARTED' } }),
    prisma.order.count(),
  ]);

  const maxFunnel = Math.max(viewsCount, cartsCount, checkoutsCount, ordersCount, 1);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <Activity className="w-6 h-6 text-blue-600" />
            <span>Customer Activity & Funnel Analytics</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real visitor telemetry: product views, shopping cart additions, checkout initiations, and completed orders.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          label="Artwork Views"
          value={viewsCount}
          sublabel="Product page sessions"
          icon={Eye}
          accent="#2563EB"
        />
        <StatCard
          label="Added to Cart"
          value={cartsCount}
          sublabel={`${viewsCount > 0 ? ((cartsCount / viewsCount) * 100).toFixed(1) : 0}% cart rate`}
          icon={ShoppingBag}
          accent="#F59E0B"
        />
        <StatCard
          label="Checkouts Initiated"
          value={checkoutsCount}
          sublabel="Checkout funnel entries"
          icon={CreditCard}
          accent="#8B5CF6"
        />
        <StatCard
          label="Completed Orders"
          value={ordersCount}
          sublabel={`${checkoutsCount > 0 ? ((ordersCount / checkoutsCount) * 100).toFixed(1) : 0}% checkout conversion`}
          icon={CheckCircle2}
          accent="#10B981"
        />
      </div>

      {/* Conversion Funnel Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-6 shadow-xs space-y-5">
        <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-3">
          Collector Conversion Funnel (Real Telemetry)
        </h2>

        <div className="space-y-4 text-xs font-mono">
          {/* Step 1: Views */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-700">
              <span className="flex items-center gap-2 font-semibold text-slate-900">
                <Eye className="w-4 h-4 text-blue-600" />
                <span>1. Artwork Explorations</span>
              </span>
              <span className="font-bold text-slate-900">{viewsCount} views</span>
            </div>
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, (viewsCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Step 2: Add to Cart */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-700">
              <span className="flex items-center gap-2 font-semibold text-slate-900">
                <ShoppingBag className="w-4 h-4 text-amber-600" />
                <span>2. Added to Cart</span>
              </span>
              <span className="font-bold text-slate-900">
                {cartsCount} items ({viewsCount > 0 ? ((cartsCount / viewsCount) * 100).toFixed(1) : 0}%)
              </span>
            </div>
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
              <div
                className="bg-amber-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, (cartsCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Step 3: Checkout Initiated */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-700">
              <span className="flex items-center gap-2 font-semibold text-slate-900">
                <CreditCard className="w-4 h-4 text-purple-600" />
                <span>3. Checkouts Started</span>
              </span>
              <span className="font-bold text-slate-900">
                {checkoutsCount} sessions ({cartsCount > 0 ? ((checkoutsCount / cartsCount) * 100).toFixed(1) : 0}%)
              </span>
            </div>
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
              <div
                className="bg-purple-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, (checkoutsCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Step 4: Completed Orders */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-700">
              <span className="flex items-center gap-2 font-semibold text-slate-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>4. Acquisitions Completed</span>
              </span>
              <span className="font-bold text-emerald-700">
                {ordersCount} orders ({checkoutsCount > 0 ? ((ordersCount / checkoutsCount) * 100).toFixed(1) : 0}%)
              </span>
            </div>
            <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.max(4, (ordersCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Activity Feed */}
      <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <h2 className="font-semibold text-sm text-slate-900">
            Live Stream of User Telemetry ({events.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Event Type</th>
                <th className="py-2.5 px-4 font-semibold">Collector / Visitor</th>
                <th className="py-2.5 px-4 font-semibold">Metadata & Telemetry Details</th>
                <th className="py-2.5 px-4 font-semibold text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 font-mono">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    No activity telemetry events recorded yet.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-900">
                      {ev.eventType}
                    </td>

                    <td className="py-3 px-4 text-slate-600">
                      {ev.user?.name || ev.user?.email || ev.sessionId || 'Guest Visitor'}
                    </td>

                    <td className="py-3 px-4 text-slate-700 font-sans">
                      {formatActivityMetadata(ev.eventType, ev.metadata)}
                    </td>

                    <td className="py-3 px-4 text-right text-slate-400">
                      {new Date(ev.createdAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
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

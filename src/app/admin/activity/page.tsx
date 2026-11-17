import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatActivityMetadata } from '@/components/admin/AuditFormatters';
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
    <div className="space-y-8 max-w-5xl">
      <div className="border-b border-[var(--edge)] pb-4">
        <h1 className="font-serif text-2xl font-bold text-[var(--ink-dark)]">
          Customer Activity & Conversion Funnel
        </h1>
        <p className="text-xs text-[var(--ink-soft)] mt-0.5">
          Real visitor telemetry: product views, shopping cart additions, checkout initiations, and completed orders.
        </p>
      </div>

      {/* Real Data Conversion Funnel */}
      <div className="card p-6 space-y-5">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Store Funnel (Real Telemetry)
        </h2>

        <div className="space-y-4 text-xs">
          {/* Step 1: Views */}
          <div className="space-y-1">
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span className="flex items-center gap-1.5 font-medium text-[var(--ink-dark)]">
                <Eye className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>1. Product Page Views</span>
              </span>
              <span className="font-semibold text-[var(--ink-dark)] font-mono font-mono-data">{viewsCount}</span>
            </div>
            <div className="w-full bg-[var(--surface-2)] h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-amber-500 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.round((viewsCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Step 2: Carts */}
          <div className="space-y-1">
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span className="flex items-center gap-1.5 font-medium text-[var(--ink-dark)]">
                <ShoppingBag className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>2. Added to Cart</span>
              </span>
              <span className="font-semibold text-[var(--ink-dark)] font-mono font-mono-data">{cartsCount}</span>
            </div>
            <div className="w-full bg-[var(--surface-2)] h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.round((cartsCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Step 3: Checkouts */}
          <div className="space-y-1">
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span className="flex items-center gap-1.5 font-medium text-[var(--ink-dark)]">
                <CreditCard className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>3. Checkouts Initiated</span>
              </span>
              <span className="font-semibold text-[var(--ink-dark)] font-mono font-mono-data">{checkoutsCount}</span>
            </div>
            <div className="w-full bg-[var(--surface-2)] h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.round((checkoutsCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>

          {/* Step 4: Orders */}
          <div className="space-y-1">
            <div className="flex justify-between text-[var(--ink-soft)]">
              <span className="flex items-center gap-1.5 font-medium text-[var(--ink-dark)]">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>4. Orders Placed</span>
              </span>
              <span className="font-semibold text-[var(--ink-dark)] font-mono font-mono-data">{ordersCount}</span>
            </div>
            <div className="w-full bg-[var(--surface-2)] h-2.5 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.round((ordersCount / maxFunnel) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Real Activity Feed */}
      <div className="card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
          Recent Activity Feed (Last 50 Events)
        </h2>

        {events.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)] text-center py-6">
            No telemetry events recorded yet. Events populate as visitors interact with paintings.
          </p>
        ) : (
          <div className="space-y-2 text-xs">
            {events.map((e) => (
              <div
                key={e.id}
                className="p-3 bg-[var(--surface-2)] border border-[var(--edge)] rounded-md flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-2.5">
                  <Activity className="w-4 h-4 text-[var(--ink-muted)] shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <span className="font-semibold text-[var(--ink-dark)]">{e.eventType}</span>
                    {e.user && (
                      <span className="text-[var(--ink-muted)]"> ({e.user.email})</span>
                    )}
                    {formatActivityMetadata(e.eventType, e.metadata)}
                  </div>
                </div>
                <span className="text-[10px] text-[var(--ink-muted)] shrink-0 font-mono font-mono-data">
                  {new Date(e.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

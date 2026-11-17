import React from 'react';
import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { StatCard } from '@/components/admin/StatCard';
import { AdminCustomerToggle } from '@/components/admin/AdminCustomerToggle';
import {
  ArrowLeft,
  Users,
  ShoppingBag,
  DollarSign,
  Mail,
  Phone,
  MapPin,
  TrendingUp,
  FileText,
  MessageSquare,
  Star,
} from 'lucide-react';

interface CustomerDetailPageProps {
  params: Promise<{
    id: string;
  }>;
}

export default async function AdminCustomerDetailPage({ params }: CustomerDetailPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { id } = await params;

  const customer = await prisma.user.findUnique({
    where: { id },
    include: {
      addresses: true,
      orders: {
        orderBy: { createdAt: 'desc' },
        include: {
          items: true,
          payments: true,
        },
      },
      reviews: {
        include: { product: true },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!customer) {
    notFound();
  }

  // Also query any contact inquiries from this email
  const inquiries = await prisma.contactMessage.findMany({
    where: { email: customer.email },
    orderBy: { createdAt: 'desc' },
  });

  // Calculate customer financials
  const paidOrders = customer.orders.filter((o) => o.paymentStatus === 'PAID');
  const lifetimeSpend = paidOrders.reduce((sum, o) => sum + o.total, 0);
  const totalOrdersCount = customer.orders.length;
  const aov = paidOrders.length > 0 ? Math.round(lifetimeSpend / paidOrders.length) : 0;

  const initials = (customer.name || customer.email)
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="space-y-6">
      {/* Back button matching FundsRoom */}
      <Link
        href={PATHS.admin.customers}
        className="inline-flex items-center gap-1.5 text-sm font-medium transition-colors"
        style={{ color: 'var(--ink-soft)' }}
      >
        <ArrowLeft size={14} /> Back to Customers
      </Link>

      {/* Customer Header Card (FundsRoom style) */}
      <div className="card p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center font-display font-bold text-base text-white shrink-0 shadow-xs"
            style={{ background: 'linear-gradient(135deg, #2563EB, #1D4ED8)' }}
          >
            {initials}
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--ink-dark)' }}>
                {customer.name || 'Unnamed Collector'}
              </h2>
              <StatusBadge status={customer.isActive ? 'ACTIVE' : 'INACTIVE'} />
            </div>
            <div className="flex items-center gap-3 text-xs mt-1 flex-wrap" style={{ color: 'var(--ink-soft)' }}>
              <span className="flex items-center gap-1">
                <Mail size={12} /> {customer.email}
              </span>
              {customer.phone && (
                <span className="flex items-center gap-1 font-mono">
                  <Phone size={12} /> {customer.phone}
                </span>
              )}
              <span className="font-mono">
                Joined: {new Date(customer.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <AdminCustomerToggle
            customerId={customer.id}
            initialActive={customer.isActive}
          />
        </div>
      </div>

      {/* Financial KPI Cards matching FundsRoom */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-soft)' }}>
              Total Billed (Spend)
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--violet-light)' }}>
              <TrendingUp size={15} style={{ color: 'var(--violet)' }} />
            </div>
          </div>
          <div className="font-display font-bold text-2xl font-mono-data" style={{ color: 'var(--ink-dark)' }}>
            {formatPrice(lifetimeSpend)}
          </div>
          <div className="text-[11px] font-mono mt-1" style={{ color: 'var(--ink-muted)' }}>
            Settled via {paidOrders.length} paid checkout(s)
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-soft)' }}>
              Orders Placed
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#ECFDF5' }}>
              <ShoppingBag size={15} style={{ color: '#059669' }} />
            </div>
          </div>
          <div className="font-display font-bold text-2xl font-mono-data" style={{ color: 'var(--ink-dark)' }}>
            {totalOrdersCount}
          </div>
          <div className="text-[11px] font-mono mt-1" style={{ color: 'var(--ink-muted)' }}>
            {customer.orders.filter((o) => o.status === 'DELIVERED').length} delivered handovers
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--ink-soft)' }}>
              Average Order Value
            </span>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#FFFBEB' }}>
              <DollarSign size={15} style={{ color: '#D97706' }} />
            </div>
          </div>
          <div className="font-display font-bold text-2xl font-mono-data" style={{ color: 'var(--ink-dark)' }}>
            {formatPrice(aov)}
          </div>
          <div className="text-[11px] font-mono mt-1" style={{ color: 'var(--ink-muted)' }}>
            Per completed art acquisition
          </div>
        </div>
      </div>

      {/* Two Column Layout: Ledger & Details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Order Ledger */}
        <div className="lg:col-span-2 space-y-6">
          <div className="card overflow-hidden">
            <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--edge)' }}>
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ background: 'var(--violet-light)' }}>
                  <FileText size={12} style={{ color: 'var(--violet)' }} />
                </div>
                <span className="font-display font-semibold text-sm" style={{ color: 'var(--ink-dark)' }}>
                  Orders & Dispatch Ledger
                </span>
              </div>
              <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
                {customer.orders.length} transaction(s)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Order #</th>
                    <th>Date</th>
                    <th>Artworks</th>
                    <th>Order Status</th>
                    <th>Payment</th>
                    <th className="text-right">Total</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {customer.orders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                        No orders recorded for this customer yet.
                      </td>
                    </tr>
                  ) : (
                    customer.orders.map((ord) => (
                      <tr key={ord.id}>
                        <td>
                          <Link
                            href={PATHS.admin.orderDetail(ord.id)}
                            className="font-mono font-bold hover:underline block"
                            style={{ color: 'var(--ink-dark)' }}
                          >
                            {ord.orderNumber}
                          </Link>
                        </td>
                        <td>
                          <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
                            {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </td>
                        <td>
                          <span className="text-xs" style={{ color: 'var(--ink-soft)' }}>
                            {ord.items.length} item{ord.items.length !== 1 ? 's' : ''}
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={ord.status} />
                        </td>
                        <td>
                          <StatusBadge status={ord.paymentStatus} />
                        </td>
                        <td className="text-right">
                          <span className="font-mono font-bold text-xs" style={{ color: 'var(--ink-dark)' }}>
                            {formatPrice(ord.total)}
                          </span>
                        </td>
                        <td className="text-right">
                          <Link
                            href={PATHS.admin.orderDetail(ord.id)}
                            className="btn btn-ghost text-xs py-1 px-2.5"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column: Saved Addresses & Inquiries */}
        <div className="space-y-6">
          {/* Shipping Addresses */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3" style={{ borderBottom: '1px solid var(--edge)' }}>
              <MapPin size={15} style={{ color: 'var(--violet)' }} />
              <span className="font-display font-semibold text-sm" style={{ color: 'var(--ink-dark)' }}>
                Registered Shipping Addresses
              </span>
            </div>

            {customer.addresses.length === 0 ? (
              <p className="text-xs italic" style={{ color: 'var(--ink-muted)' }}>
                No saved shipping addresses on profile.
              </p>
            ) : (
              <div className="space-y-3">
                {customer.addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-3 rounded-lg text-xs space-y-1"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--edge)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold" style={{ color: 'var(--ink-dark)' }}>{addr.name}</span>
                      {addr.isDefault && (
                        <span className="stamp-badge text-[10px] py-0.5 px-1.5" style={{ background: '#ECFDF5', color: '#059669', borderColor: '#A7F3D0' }}>
                          Default
                        </span>
                      )}
                    </div>
                    <div style={{ color: 'var(--ink-soft)' }}>{addr.addressLine1}</div>
                    {addr.addressLine2 && <div style={{ color: 'var(--ink-soft)' }}>{addr.addressLine2}</div>}
                    <div className="font-mono" style={{ color: 'var(--ink-muted)' }}>
                      {addr.city}, {addr.state} - {addr.postalCode}
                    </div>
                    {addr.phone && <div className="font-mono text-[11px]" style={{ color: 'var(--ink-soft)' }}>Phone: {addr.phone}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Inquiries */}
          <div className="card p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3" style={{ borderBottom: '1px solid var(--edge)' }}>
              <MessageSquare size={15} style={{ color: 'var(--violet)' }} />
              <span className="font-display font-semibold text-sm" style={{ color: 'var(--ink-dark)' }}>
                Patron Inquiries ({inquiries.length})
              </span>
            </div>

            {inquiries.length === 0 ? (
              <p className="text-xs italic" style={{ color: 'var(--ink-muted)' }}>
                No inquiries submitted by this patron.
              </p>
            ) : (
              <div className="space-y-3">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="p-3 rounded-lg text-xs space-y-1.5"
                    style={{ background: 'var(--surface-2)', border: '1px solid var(--edge)' }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold truncate" style={{ color: 'var(--ink-dark)' }}>{inq.subject}</span>
                      <StatusBadge status={inq.status} />
                    </div>
                    <p className="line-clamp-2" style={{ color: 'var(--ink-soft)' }}>{inq.message}</p>
                    <span className="font-mono text-[10px] block" style={{ color: 'var(--ink-muted)' }}>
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

import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { ChevronRight, Shield } from 'lucide-react';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { ProfileQuickLinks } from '@/components/shop/ProfileQuickLinks';
import { PersonalDetailsForm } from '@/components/shop/PersonalDetailsForm';
import { SavedAddressForm } from '@/components/shop/SavedAddressForm';

export const dynamic = 'force-dynamic';

export default async function CustomerProfilePage() {
  const session = await getServerAuthSession();

  if (!session || !session.user) {
    redirect(PATHS.account.login(PATHS.account.profile));
  }

  const [user, ordersCount, recentOrders, defaultAddress] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true, email: true, phone: true, emailVerified: true },
    }),
    prisma.order.count({
      where: { userId: session.user.id },
    }),
    prisma.order.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: 3,
      include: { items: true },
    }),
    prisma.address.findFirst({
      where: { userId: session.user.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        name: true,
        phone: true,
        addressLine1: true,
        addressLine2: true,
        landmark: true,
        city: true,
        state: true,
        postalCode: true,
      },
    }),
  ]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Profile Header */}
      <div className="border-b border-slate-200 pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {user?.name || session.user.email}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{session.user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <SignOutButton />
        </div>
      </div>

      {/* Administrator Portal Gateway for Staff & Owners */}
      {(session.user.role === 'OWNER' || session.user.role === 'STAFF') && (
        <div className="p-5 bg-blue-50 text-slate-900 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-blue-200">
          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-blue-700 font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
              <span>Admin Access ({session.user.role})</span>
            </span>
            <p className="text-base font-semibold text-slate-900">
              Admin Dashboard
            </p>
            <p className="text-xs text-slate-600">
              Manage artworks, inventory, orders, and store settings.
            </p>
          </div>
          <Link
            href={PATHS.admin.dashboard}
            className="btn-primary text-xs min-h-[44px] px-4 flex items-center justify-center gap-2 whitespace-nowrap self-start sm:self-center"
          >
            <span>Open Admin</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Account Hub Quick Links */}
      <ProfileQuickLinks ordersCount={ordersCount} />

      {/* Personal Details */}
      <PersonalDetailsForm
        initialUser={{
          name: user?.name || session.user.name || '',
          email: user?.email || session.user.email,
          phone: user?.phone || null,
          emailVerified: Boolean(user?.emailVerified ?? session.user.emailVerified),
        }}
      />

      {/* Saved Delivery Address */}
      <SavedAddressForm initialAddress={defaultAddress} defaultName={user?.name || ''} />

      {/* Recent Orders Overview */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-lg font-semibold text-slate-900">Recent Orders</h2>
          <Link
            href={PATHS.account.orders}
            className="min-h-[40px] inline-flex items-center px-2 text-xs font-medium text-blue-600 hover:underline focus-ring rounded-md"
          >
            View All ({ordersCount})
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-8 bg-white border border-slate-200 rounded-lg text-center space-y-3">
            <p className="text-base text-slate-900 font-semibold">No orders yet</p>
            <p className="text-xs sm:text-sm text-slate-500">
              Your orders will appear here once you complete a purchase.
            </p>
            <div className="pt-1">
              <Link href={PATHS.catalog()} className="btn-primary text-xs min-h-[44px] px-5">
                Browse Paintings
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {recentOrders.map((ord) => (
              <div
                key={ord.id}
                className="p-4 sm:p-5 bg-white border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-sm text-slate-900">
                      {ord.orderNumber}
                    </span>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-md font-semibold border ${
                        ord.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ord.status === 'CANCELLED'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    • {ord.items.length} {ord.items.length === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="font-semibold text-sm text-slate-900">
                    {formatPrice(ord.total)}
                  </span>
                  <Link
                    href={PATHS.account.orderDetail(ord.id)}
                    className="btn-secondary text-xs min-h-[40px] px-4"
                  >
                    Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

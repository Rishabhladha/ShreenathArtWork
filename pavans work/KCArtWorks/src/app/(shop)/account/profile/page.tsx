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
import { SavedAddressForm } from '@/components/shop/SavedAddressForm';

export default async function CustomerProfilePage() {
  const session = await getServerAuthSession();

  if (!session || !session.user) {
    redirect(PATHS.account.login(PATHS.account.profile));
  }

  const [user, ordersCount, recentOrders, defaultAddress] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { name: true },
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
      <div className="border-b border-[#DEC99C] pb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10]">
            {user?.name || session.user.email}
          </h1>
          <p className="text-xs sm:text-sm text-[#7A694F] mt-0.5">{session.user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          <SignOutButton />
        </div>
      </div>

      {/* Administrator Portal Gateway for Staff & Owners */}
      {(session.user.role === 'OWNER' || session.user.role === 'STAFF') && (
        <div className="p-5 bg-[#F8EED3] text-[#231C10] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#DEC99C]">
          <div className="space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-[#8C6205] font-semibold flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#8C6205]" aria-hidden="true" />
              <span>Admin Access ({session.user.role})</span>
            </span>
            <p className="text-base font-semibold text-[#231C10]">
              Admin Dashboard
            </p>
            <p className="text-xs text-[#4A3E2D]">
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

      {/* Saved Delivery Address */}
      <SavedAddressForm initialAddress={defaultAddress} defaultName={user?.name || ''} />

      {/* Recent Orders Overview */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between border-b border-[#DEC99C] pb-3">
          <h2 className="text-lg font-semibold text-[#231C10]">Recent Orders</h2>
          <Link
            href={PATHS.account.orders}
            className="min-h-[40px] inline-flex items-center px-2 text-xs font-medium text-[#8C6205] hover:underline focus-ring rounded-md"
          >
            View All ({ordersCount})
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-8 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg text-center space-y-3">
            <p className="text-base text-[#231C10] font-semibold">No orders yet</p>
            <p className="text-xs sm:text-sm text-[#7A694F]">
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
                className="p-4 sm:p-5 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-sm text-[#231C10]">
                      {ord.orderNumber}
                    </span>
                    <span
                      className={`text-[11px] px-2.5 py-0.5 rounded-md font-semibold border ${
                        ord.status === 'DELIVERED'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : ord.status === 'CANCELLED'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-[#F8EED3] text-[#8C6205] border-[#DEC99C]'
                      }`}
                    >
                      {ord.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#7A694F] mt-1">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}{' '}
                    • {ord.items.length} {ord.items.length === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <span className="font-semibold text-sm text-[#231C10]">
                    {formatPrice(ord.total)}
                  </span>
                  <Link
                    href={`/account/orders/${ord.id}`}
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

import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import {
  Package,
  Heart,
  MapPin,
  RotateCcw,
  User,
  ChevronRight,
  Shield,
  Sparkles,
} from 'lucide-react';
import { SignOutButton } from '@/components/layout/SignOutButton';
import { DeleteAccountSection } from '@/components/account/DeleteAccountSection';

export default async function CustomerProfilePage() {
  const session = await getServerAuthSession();

  if (!session || !session.user) {
    redirect(PATHS.account.login(PATHS.account.profile));
  }

  const [user, ordersCount, returnsCount, recentOrders] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      include: { addresses: true },
    }),
    prisma.order.count({
      where: { userId: session.user.id },
    }),
    prisma.return.count({
      where: { userId: session.user.id },
    }),
    prisma.order.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      take: 3,
      include: { items: true },
    }),
  ]);

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-10 sm:py-16 text-[#1A1613]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Profile Header */}
        <div className="border-b border-[#D9CDB8] pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
              Collector Portal
            </span>
            <h1 className="font-serif text-3xl font-semibold text-[#1A1613]">
              Namaste, {user?.name || session.user.email}
            </h1>
            <p className="text-xs text-[#5C554C] mt-0.5">{session.user.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <SignOutButton />
          </div>
        </div>

        {/* Administrator Portal Gateway for Staff & Owners */}
        {(session.user.role === 'OWNER' || session.user.role === 'STAFF') && (
          <div className="p-5 bg-[#1A1613] text-[#FBF8F3] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-[#3D352E]">
            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-widest text-[#B58A3C] font-mono font-semibold flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#B58A3C]" />
                <span>Gallery Administration Privilege ({session.user.role})</span>
              </span>
              <p className="font-serif text-lg font-bold text-white">
                Gallery Backoffice Admin Panel
              </p>
              <p className="text-xs text-[#D9CDB8]">
                You have authorized clearance to manage paintings, stock, invoices, and backoffice settings.
              </p>
            </div>
            <Link
              href={PATHS.admin.dashboard}
              className="btn-primary bg-[#B58A3C] hover:bg-[#8C6A2A] text-white text-xs py-2.5 px-4 flex items-center justify-center gap-2 whitespace-nowrap self-start sm:self-center shadow-xs"
            >
              <span>Launch Backoffice</span>
              <ChevronRight className="w-4 h-4 text-white" />
            </Link>
          </div>
        )}

        {/* Quick Navigation Cards: Orders, Wishlist, Addresses, Returns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/account/orders"
            className="p-5 bg-white border border-[#D9CDB8] rounded-md hover:border-[#B58A3C] transition-colors space-y-2 group shadow-xs"
          >
            <div className="flex items-center justify-between">
              <Package className="w-5 h-5 text-[#B58A3C]" />
              <ChevronRight className="w-4 h-4 text-[#8A8175] group-hover:text-[#1A1613]" />
            </div>
            <p className="font-serif text-base font-semibold text-[#1A1613]">Orders</p>
            <p className="text-xs text-[#5C554C]">{ordersCount} total orders</p>
          </Link>

          <Link
            href="/account/wishlist"
            className="p-5 bg-white border border-[#D9CDB8] rounded-md hover:border-[#B58A3C] transition-colors space-y-2 group shadow-xs"
          >
            <div className="flex items-center justify-between">
              <Heart className="w-5 h-5 text-[#B58A3C]" />
              <ChevronRight className="w-4 h-4 text-[#8A8175] group-hover:text-[#1A1613]" />
            </div>
            <p className="font-serif text-base font-semibold text-[#1A1613]">Saved Art</p>
            <p className="text-xs text-[#5C554C]">Curated favorites</p>
          </Link>

          <Link
            href="/account/addresses"
            className="p-5 bg-white border border-[#D9CDB8] rounded-md hover:border-[#B58A3C] transition-colors space-y-2 group shadow-xs"
          >
            <div className="flex items-center justify-between">
              <MapPin className="w-5 h-5 text-[#B58A3C]" />
              <ChevronRight className="w-4 h-4 text-[#8A8175] group-hover:text-[#1A1613]" />
            </div>
            <p className="font-serif text-base font-semibold text-[#1A1613]">Addresses</p>
            <p className="text-xs text-[#5C554C]">{user?.addresses?.length || 0} destinations</p>
          </Link>

          <Link
            href="/account/returns"
            className="p-5 bg-white border border-[#D9CDB8] rounded-md hover:border-[#B58A3C] transition-colors space-y-2 group shadow-xs"
          >
            <div className="flex items-center justify-between">
              <RotateCcw className="w-5 h-5 text-[#B58A3C]" />
              <ChevronRight className="w-4 h-4 text-[#8A8175] group-hover:text-[#1A1613]" />
            </div>
            <p className="font-serif text-base font-semibold text-[#1A1613]">Returns & Claims</p>
            <p className="text-xs text-[#5C554C]">{returnsCount} requests</p>
          </Link>
        </div>

        {/* Recent Orders Overview */}
        <div className="space-y-4 pt-2">
          <div className="flex items-baseline justify-between border-b border-[#D9CDB8] pb-3">
            <h2 className="font-serif text-xl font-semibold text-[#1A1613]">Recent Purchases</h2>
            <Link href="/account/orders" className="text-xs text-[#B58A3C] hover:underline">
              View All ({ordersCount})
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="p-8 bg-white border border-[#D9CDB8] rounded-md text-center space-y-2">
              <p className="font-serif text-base text-[#1A1613]">No orders placed yet</p>
              <p className="text-xs text-[#5C554C]">
                Your art collection purchases will appear here once you place an order.
              </p>
              <div className="pt-2">
                <Link href="/catalog" className="btn-primary text-xs py-2 px-4">
                  Explore Gallery Paintings
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-5 bg-white border border-[#D9CDB8] rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif font-bold text-sm text-[#1A1613]">
                        {ord.orderNumber}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-xs bg-[#EDE6DA] text-[#1A1613] font-medium border border-[#D9CDB8]">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#8A8175] mt-1">
                      {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      | {ord.items.length} artwork(s)
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-sm text-[#1A1613] font-mono">
                      {formatPrice(ord.total)}
                    </span>
                    <Link
                      href={`/account/orders/${ord.id}`}
                      className="btn-secondary text-xs py-1.5 px-3"
                    >
                      View Details & Invoice
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* DPDP Act 2023 Account Deletion */}
        <DeleteAccountSection />
      </div>
    </div>
  );
}

import React from 'react';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getServerAuthSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Package, ChevronRight, ArrowLeft } from 'lucide-react';

export default async function CustomerOrdersPage() {
  const session = await getServerAuthSession();

  if (!session || !session.user) {
    redirect(PATHS.account.login(PATHS.account.orders));
  }

  const orders = await prisma.order.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'desc' },
    include: { items: true },
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div>
        <Link
          href={PATHS.account.profile}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs text-[#7A694F] hover:text-[#8C6205] focus-ring rounded-md px-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Account</span>
        </Link>
      </div>

      <div className="border-b border-[#DEC99C] pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10]">
          My Orders ({orders.length})
        </h1>
      </div>

      {orders.length === 0 ? (
        <div className="p-12 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg text-center space-y-3">
          <Package className="w-10 h-10 text-[#C7B38E] mx-auto" aria-hidden="true" />
          <p className="text-base font-semibold text-[#231C10]">No orders found</p>
          <p className="text-sm text-[#7A694F]">
            You have not placed any orders yet.
          </p>
          <div className="pt-2">
            <Link href={PATHS.catalog()} className="btn-primary text-xs min-h-[44px] px-5">
              Browse Paintings
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="p-5 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DEC99C] pb-3.5">
                <div>
                  <span className="text-base font-bold text-[#231C10]">
                    {order.orderNumber}
                  </span>
                  <p className="text-xs text-[#7A694F] mt-0.5">
                    Placed on{' '}
                    {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <span
                    className={`text-xs px-2.5 py-1 rounded-md font-semibold border ${
                      order.status === 'DELIVERED'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : order.status === 'CANCELLED'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : 'bg-[#F8EED3] text-[#8C6205] border-[#DEC99C]'
                    }`}
                  >
                    {order.status}
                  </span>
                  <Link
                    href={`/account/orders/${order.id}`}
                    className="btn-secondary text-xs min-h-[40px] px-4 flex items-center gap-1"
                  >
                    <span>View Order</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="space-y-2 text-xs text-[#4A3E2D]">
                {order.items.map((i) => (
                  <div key={i.id} className="flex justify-between gap-4">
                    <span>
                      {i.titleSnapshot} ({i.sizeSnapshot}, {i.frameSnapshot}) &times; {i.quantity}
                    </span>
                    <span className="font-semibold text-[#231C10] shrink-0">
                      {formatPrice(i.subtotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#E8DAC0] flex flex-wrap justify-between items-baseline gap-2 text-xs">
                <span className="text-[#7A694F]">
                  Payment: {order.paymentMethod} ({order.paymentStatus})
                </span>
                <span className="font-bold text-sm text-[#231C10]">
                  Total: {formatPrice(order.total)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

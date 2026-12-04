'use client';

import React from 'react';
import Link from 'next/link';
import { useWishlistStore } from '@/store/wishlist-store';
import { useMounted } from '@/hooks/use-mounted';
import { PATHS } from '@/lib/paths';
import { Package, Heart, Sparkles, ChevronRight } from 'lucide-react';

export function ProfileQuickLinks({ ordersCount }: { ordersCount: number }) {
  const mounted = useMounted();
  const wishlistCount = useWishlistStore((state) => state.items.length);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <Link
        href={PATHS.account.orders}
        className="p-4 bg-white border border-slate-200 rounded-lg hover:border-blue-500 transition-colors flex items-center justify-between gap-3 group focus-ring"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
            <Package className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-600">
              My Orders
            </p>
            <p className="text-xs text-slate-500 lining-nums tabular-nums">
              {ordersCount} {ordersCount === 1 ? 'order' : 'orders'}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
      </Link>

      <Link
        href={PATHS.account.wishlist}
        className="p-4 bg-white border border-slate-200 rounded-lg hover:border-blue-500 transition-colors flex items-center justify-between gap-3 group focus-ring"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
            <Heart className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-600">
              Saved Paintings
            </p>
            <p className="text-xs text-slate-500 lining-nums tabular-nums">
              {mounted ? `${wishlistCount} ${wishlistCount === 1 ? 'saved' : 'saved'}` : 'Wishlist'}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
      </Link>

      <Link
        href={PATHS.customOrder}
        className="p-4 bg-white border border-slate-200 rounded-lg hover:border-blue-500 transition-colors flex items-center justify-between gap-3 group focus-ring"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-md bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
            <Sparkles className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-600">
              Custom Request
            </p>
            <p className="text-xs text-slate-500">
              Commission an artwork
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
      </Link>
    </div>
  );
}

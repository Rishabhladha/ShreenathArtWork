'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useWishlistStore } from '@/store/wishlist-store';
import { useMounted } from '@/hooks/use-mounted';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Heart, Trash2, ArrowLeft } from 'lucide-react';

function WishlistCardImage({
  image,
  slug,
  title,
}: {
  image?: string;
  slug: string;
  title: string;
}) {
  const preferredSrc = image?.trim() || '/placeholder-artwork.svg';
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const finalSrc = failedSrc === preferredSrc ? '/placeholder-artwork.svg' : preferredSrc;

  return (
    <Link
      href={PATHS.product(slug)}
      className="relative block aspect-[4/5] bg-[#F5EFE0] border-b border-[#E8DAC0] overflow-hidden focus-ring group"
    >
      <Image
        src={finalSrc}
        alt={title}
        fill
        loading="eager"
        unoptimized={finalSrc.endsWith('.svg')}
        sizes="(max-width: 640px) calc(100vw - 2.5rem), (max-width: 1024px) 46vw, 310px"
        className="object-cover object-top"
        onError={() => {
          if (failedSrc !== finalSrc) {
            setFailedSrc(finalSrc);
          }
        }}
      />
    </Link>
  );
}

export default function WishlistPage() {
  const mounted = useMounted();
  const { items, removeItem, clearWishlist } = useWishlistStore();
  const [confirmClearWishlist, setConfirmClearWishlist] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  if (!mounted) {
    return (
      <div
        className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse"
        aria-busy="true"
        aria-label="Loading saved paintings"
      >
        <div className="h-5 w-28 bg-[#E8DAC0] rounded-md" />
        <div className="border-b border-[#DEC99C] pb-4 flex items-baseline justify-between">
          <div className="h-8 w-56 bg-[#E8DAC0] rounded-md" />
          <div className="h-6 w-24 bg-[#EFE6D2] rounded-md" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="h-80 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg" />
          <div className="h-80 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg" />
          <div className="h-80 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-5">
        <div className="w-14 h-14 rounded-full bg-[#F8EED3] border border-[#DEC99C] flex items-center justify-center mx-auto text-[#8C6205]">
          <Heart className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10]">
            Your Wishlist is Empty
          </h1>
          <p className="text-sm text-[#4A3E2D] max-w-sm mx-auto">
            Browse our collection and save your favorite paintings here.
          </p>
        </div>
        <div className="pt-1">
          <Link href={PATHS.catalog()} className="btn-primary text-xs min-h-[44px] px-6">
            Browse Paintings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <p className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </p>
      <div className="flex items-center justify-between gap-3">
        <Link
          href={PATHS.account.profile}
          className="min-h-[40px] inline-flex items-center gap-1.5 text-xs text-[#7A694F] hover:text-[#8C6205] focus-ring rounded-md px-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Account</span>
        </Link>
        <Link
          href={PATHS.catalog()}
          className="min-h-[40px] inline-flex items-center text-xs font-medium text-[#8C6205] hover:underline focus-ring rounded-md px-1"
        >
          Browse Catalog
        </Link>
      </div>

      <div className="border-b border-[#DEC99C] pb-4 flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10] lining-nums tabular-nums">
            Saved Paintings ({items.length})
          </h1>
        </div>
        {confirmClearWishlist ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#4A3E2D]">Clear all?</span>
            <button
              type="button"
              onClick={() => {
                clearWishlist();
                setConfirmClearWishlist(false);
                setStatusAnnouncement('Cleared all saved paintings from wishlist.');
              }}
              className="min-h-[40px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md focus-ring"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearWishlist(false)}
              className="btn-secondary min-h-[40px] px-3 text-xs"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearWishlist(true)}
            className="min-h-[40px] px-3 text-xs font-medium text-[#7A694F] hover:text-red-600 focus-ring rounded-md"
          >
            Clear Wishlist
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {items.map((item) => (
          <div
            key={item.productId}
            className="bg-[#FFFDF8] border border-[#DEC99C] rounded-lg overflow-hidden flex flex-col justify-between"
          >
            <div>
              <WishlistCardImage image={item.image} slug={item.slug} title={item.title} />
              <div className="p-4 space-y-1">
                <Link
                  href={PATHS.product(item.slug)}
                  className="text-sm sm:text-base font-semibold text-[#231C10] hover:text-[#8C6205] leading-snug line-clamp-2 block focus-ring rounded-sm"
                >
                  {item.title}
                </Link>
                <p className="text-sm font-semibold text-[#231C10] lining-nums tabular-nums">
                  {formatPrice(item.price)}
                </p>
              </div>
            </div>

            <div className="p-4 pt-3 border-t border-[#E8DAC0] flex items-center justify-between gap-2.5">
              <Link
                href={PATHS.product(item.slug)}
                className="btn-primary text-xs min-h-[44px] px-4 flex-1 text-center"
              >
                View Painting
              </Link>
              <button
                type="button"
                onClick={() => {
                  removeItem(item.productId);
                  setStatusAnnouncement(`Removed ${item.title} from wishlist.`);
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7A694F] hover:text-red-600 hover:bg-red-50 border border-[#DEC99C] rounded-md focus-ring transition-colors"
                aria-label={`Remove ${item.title} from wishlist`}
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

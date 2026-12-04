'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatPrice } from '@/lib/money';
import { useWishlistStore } from '@/store/wishlist-store';
import { useMounted } from '@/hooks/use-mounted';
import { Heart } from 'lucide-react';
import { PATHS } from '@/lib/paths';

interface ProductCardProps {
  id: string;
  title: string;
  slug: string;
  categoryName?: string;
  price: number;
  mrp?: number | null;
  image: string;
  stock: number;
  variantCount?: number;
  hasPriceRange?: boolean;
}

export function ProductCard({
  id,
  title,
  slug,
  categoryName,
  price,
  mrp,
  image,
  stock,
  variantCount,
  hasPriceRange,
}: ProductCardProps) {
  const mounted = useMounted();
  const { isInWishlist, addItem, removeItem } = useWishlistStore();
  const wishlisted = mounted && isInWishlist(id);

  const rawImage = image?.trim() || '/placeholder-artwork.svg';
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [wishlistStatus, setWishlistStatus] = useState('');
  const imgSrc = failedSrc === rawImage ? '/placeholder-artwork.svg' : rawImage;

  const discountPercent =
    mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishlisted) {
      removeItem(id);
      setWishlistStatus(`Removed ${title} from saved paintings.`);
    } else {
      addItem({ productId: id, title, slug, price, image: imgSrc });
      setWishlistStatus(`Saved ${title} to your wishlist.`);
    }
  };

  const productUrl = PATHS.product(slug);

  return (
    <article className="group bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col transition-colors hover:border-blue-500 relative">
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {wishlistStatus}
      </span>

      {/* Clean Image Container */}
      <Link
        href={productUrl}
        prefetch={true}
        tabIndex={-1}
        aria-hidden="true"
        className="relative block aspect-[4/5] bg-slate-50 border-b border-slate-100 overflow-hidden"
      >
        <Image
          src={imgSrc}
          alt=""
          fill
          unoptimized={imgSrc.endsWith('.svg')}
          sizes="(max-width: 640px) calc(100vw - 2.5rem), (max-width: 1024px) 46vw, 310px"
          className="object-cover object-top transition-transform duration-300 group-hover:scale-[1.02] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          onError={() => {
            if (failedSrc !== rawImage) {
              setFailedSrc(rawImage);
            }
          }}
        />

        {discountPercent > 0 && (
          <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-blue-600 text-white text-[11px] font-semibold rounded-md z-10">
            -{discountPercent}%
          </div>
        )}
      </Link>

      {/* Wishlist Button - 44x44px touch target */}
      <button
        type="button"
        onClick={toggleWishlist}
        aria-pressed={wishlisted}
        aria-label={wishlisted ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
        className={`absolute top-2.5 right-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-md border transition-colors focus-ring z-10 ${
          wishlisted
            ? 'bg-blue-600 border-blue-600 text-white'
            : 'bg-white/95 border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-500'
        }`}
      >
        <Heart
          className={`w-4 h-4 ${wishlisted ? 'fill-white text-white' : ''}`}
        />
      </button>

      {/* Details */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5 bg-white">
        <div className="space-y-1">
          {(categoryName || (variantCount && variantCount > 1)) && (
            <div className="flex items-center justify-between gap-2">
              {categoryName ? (
                <p className="text-[11px] font-medium text-blue-600 truncate">
                  {categoryName}
                </p>
              ) : (
                <span />
              )}
              {variantCount && variantCount > 1 && (
                <span className="text-[11px] text-slate-500 shrink-0 lining-nums tabular-nums">
                  {variantCount} options
                </span>
              )}
            </div>
          )}
          <h3 className="text-sm sm:text-base font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-blue-600 transition-colors">
            <Link href={productUrl} prefetch={true} className="focus-ring rounded-sm">
              {title}
            </Link>
          </h3>
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-1.5 min-w-0 lining-nums tabular-nums">
            {hasPriceRange && (
              <span className="text-[11px] text-slate-500 font-normal">From</span>
            )}
            <span className="font-semibold text-base text-slate-900">
              {formatPrice(price)}
            </span>
            {mrp && mrp > price && (
              <span className="text-xs text-slate-400 line-through">
                {formatPrice(mrp)}
              </span>
            )}
          </div>
          {stock > 0 ? (
            <span className="text-[11px] text-emerald-700 font-medium shrink-0">
              In stock
            </span>
          ) : (
            <span className="text-[11px] text-slate-500 font-medium shrink-0">
              Commission
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

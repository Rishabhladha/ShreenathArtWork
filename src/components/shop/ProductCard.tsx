'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatPrice } from '@/lib/money';
import { useWishlistStore } from '@/store/wishlist-store';
import { Heart, Loader2 } from 'lucide-react';
import { PATHS } from '@/lib/paths';

interface ProductCardProps {
  id: string;
  title: string;
  slug: string;
  medium: string;
  categoryName?: string;
  price: number;
  mrp?: number | null;
  image: string;
  secondaryImage?: string | null;
  stock: number;
}

export function ProductCard({
  id,
  title,
  slug,
  medium,
  categoryName,
  price,
  mrp,
  image,
  secondaryImage,
  stock,
}: ProductCardProps) {
  const { isInWishlist, addItem, removeItem } = useWishlistStore();
  const wishlisted = isInWishlist(id);
  const [imgSrc, setImgSrc] = useState(image || '/placeholder-artwork.svg');
  const [imgLoading, setImgLoading] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const toggleWishlist = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (wishlisted) {
      removeItem(id);
    } else {
      addItem({ productId: id, title, slug, price, image: imgSrc });
    }
  };

  const handleNavigate = () => {
    setIsNavigating(true);
  };

  const productUrl = PATHS.product(slug);
  const discountPercent = mrp && mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;

  return (
    <article
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="group bg-white border border-[#D9CDB8] rounded-xs overflow-hidden flex flex-col transition-all duration-300 shadow-[0_2px_8px_rgba(26,22,19,0.04)] hover:shadow-[0_12px_28px_rgba(26,22,19,0.1)] hover:border-[#B58A3C] relative"
    >
      {/* Artwork Image Container - object-contain prevents cropping sacred motifs */}
      <Link
        href={productUrl}
        prefetch={true}
        onClick={handleNavigate}
        className="relative block aspect-[4/5] bg-[#FBF8F3] overflow-hidden border-b border-[#EDE6DA] focus-ring"
      >
        {/* Shimmer Placeholder */}
        {imgLoading && (
          <div className="absolute inset-0 bg-[#EDE6DA] animate-pulse flex items-center justify-center z-0">
            <span className="text-[10px] text-[#8A8175] tracking-widest uppercase font-mono">
              Nathdwara Art...
            </span>
          </div>
        )}

        {/* Primary Image */}
        <Image
          src={imgSrc}
          alt={title}
          fill
          quality={85}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className={`object-contain p-2 sm:p-3 transition-all duration-500 ease-out ${
            secondaryImage && isHovered ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
          } ${imgLoading ? 'opacity-0' : 'opacity-100'}`}
          onLoad={() => setImgLoading(false)}
          onError={() => {
            if (imgSrc !== '/placeholder-artwork.svg') {
              setImgSrc('/placeholder-artwork.svg');
            }
            setImgLoading(false);
          }}
        />

        {/* Secondary Image for smooth hover swap */}
        {secondaryImage && (
          <Image
            src={secondaryImage}
            alt={`${title} alternate view`}
            fill
            quality={85}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className={`object-contain p-2 sm:p-3 transition-all duration-500 ease-out ${
              isHovered ? 'opacity-100 scale-100' : 'opacity-0 scale-105'
            }`}
          />
        )}

        {/* Navigation Loading Spinner */}
        {isNavigating && (
          <div className="absolute inset-0 bg-[#1A1613]/40 backdrop-blur-[1px] flex items-center justify-center transition-opacity z-20">
            <div className="flex items-center gap-2 bg-[#1A1613]/95 text-[#FBF8F3] text-xs px-3.5 py-2 rounded-xs shadow-lg">
              <Loader2 className="w-4 h-4 animate-spin text-[#B58A3C]" />
              <span className="font-medium">Opening artwork...</span>
            </div>
          </div>
        )}

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={toggleWishlist}
          className="absolute top-2.5 right-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/95 backdrop-blur-sm border border-[#D9CDB8] rounded-xs text-[#1A1613] hover:text-[#B58A3C] transition-colors focus-ring shadow-xs z-10"
          aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart
            className={`w-4 h-4 transition-transform duration-200 ${
              wishlisted ? 'fill-[#B58A3C] text-[#B58A3C] scale-110' : 'text-[#1A1613]'
            }`}
          />
        </button>

        {/* Discount Badge */}
        {discountPercent > 0 && (
          <div className="absolute top-2.5 left-2.5 px-2 py-0.5 bg-[#B58A3C] text-white text-[10px] tracking-wider uppercase font-mono font-bold rounded-xs shadow-xs z-10">
            {discountPercent}% OFF
          </div>
        )}

        {/* Out of Stock / Low Stock Badge */}
        {stock <= 0 ? (
          <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 bg-[#1A1613]/90 text-[#FBF8F3] text-[10px] tracking-wider uppercase font-mono font-medium rounded-xs z-10 shadow-xs">
            Made to Order
          </div>
        ) : stock <= 2 ? (
          <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 bg-[#B7791F] text-white text-[10px] tracking-wider uppercase font-mono font-medium rounded-xs z-10 shadow-xs">
            Only {stock} Left
          </div>
        ) : null}
      </Link>

      {/* Artwork Information */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3 bg-white">
        <div>
          {categoryName && (
            <p className="text-[10px] sm:text-[11px] uppercase tracking-wider text-[#B58A3C] font-mono font-medium">
              {categoryName}
            </p>
          )}
          <h3 className="font-serif text-base sm:text-lg font-semibold text-[#1A1613] mt-1 line-clamp-1 group-hover:text-[#B58A3C] transition-colors">
            <Link href={productUrl} prefetch={true} onClick={handleNavigate}>
              {title}
            </Link>
          </h3>
          <p className="text-xs text-[#5C554C] line-clamp-1 mt-0.5">{medium}</p>
        </div>

        {/* Price & Stock Line */}
        <div className="pt-3 border-t border-[#EDE6DA] flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="font-semibold text-base sm:text-lg text-[#1A1613] font-mono">
              {formatPrice(price)}
            </span>
            {mrp && mrp > price && (
              <span className="text-xs text-[#8A8175] line-through font-mono">
                {formatPrice(mrp)}
              </span>
            )}
          </div>
          <span className="text-[11px] text-[#4F6B57] font-medium flex items-center gap-1.5 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4F6B57]" />
            <span>{stock > 0 ? `${stock} in studio` : 'Commission'}</span>
          </span>
        </div>
      </div>
    </article>
  );
}

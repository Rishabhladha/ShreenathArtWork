'use client';

import React from 'react';

export interface PriceProps {
  salePrice: number; // in paise
  mrp?: number | null; // in paise
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showDiscount?: boolean;
  prefix?: string;
  className?: string;
}

export function Price({
  salePrice,
  mrp,
  size = 'md',
  showDiscount = true,
  prefix,
  className = '',
}: PriceProps) {
  const formatRupees = (paise: number) => {
    const rupees = Math.round(paise / 100);
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(rupees);
  };

  const hasDiscount = Boolean(mrp && mrp > salePrice);
  const discountPercent = hasDiscount && mrp ? Math.round(((mrp - salePrice) / mrp) * 100) : 0;

  const sizeClasses = {
    sm: 'text-sm font-semibold',
    md: 'text-base font-semibold',
    lg: 'text-xl sm:text-2xl font-bold font-serif',
    xl: 'text-2xl sm:text-3xl font-bold font-serif',
  }[size];

  return (
    <div className={`inline-flex items-baseline flex-wrap gap-2 text-left ${className}`}>
      {prefix && (
        <span className="text-xs text-[#5C554C] font-normal uppercase tracking-wider">
          {prefix}
        </span>
      )}

      {/* Primary Sale Price */}
      <span className={`text-[#1A1613] tracking-tight ${sizeClasses}`}>
        {formatRupees(salePrice)}
      </span>

      {/* Strikethrough MRP */}
      {hasDiscount && mrp && (
        <span className="text-xs sm:text-sm text-[#8A8175] line-through font-mono">
          {formatRupees(mrp)}
        </span>
      )}

      {/* % Off Badge */}
      {hasDiscount && showDiscount && discountPercent > 0 && (
        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-xs bg-[#FDF2F0] text-[#A63A2B] border border-[#F5C2BC]">
          {discountPercent}% OFF
        </span>
      )}
    </div>
  );
}

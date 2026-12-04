'use client';

import React, { useId, useState } from 'react';
import { useCartStore } from '@/store/cart-store';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Tag, Check, AlertCircle, X } from 'lucide-react';

interface CouponControlProps {
  compact?: boolean;
  onAnnouncement?: (msg: string) => void;
}

/**
 * Shared coupon input, validation, applied-coupon chip, and removal notice
 * used across CartPage, CartDrawer, and CheckoutPage.
 */
export function CouponControl({ compact = false, onAnnouncement }: CouponControlProps) {
  const inputId = useId();
  const errorId = useId();

  const {
    coupon,
    couponNotice,
    applyCoupon,
    removeCoupon,
    clearCouponNotice,
    getSubtotal,
  } = useCartStore();

  const [couponInput, setCouponInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = getSubtotal();

  const handleApplyCoupon = async () => {
    if (!couponInput.trim() || loading) return;

    setLoading(true);
    setError(null);
    clearCouponNotice();

    try {
      const res = await fetch(PATHS.api.coupon.validate, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput.trim(), subtotal }),
      });

      const data = await res.json();
      if (!res.ok || !data.coupon) {
        throw new Error(data.error || 'Invalid discount coupon');
      }

      const c = data.coupon;
      applyCoupon({
        code: c.code,
        description: c.description,
        discountAmount: c.discountAmount,
        discountType: c.discountType,
        discountValue: c.discountValue,
        minOrderValue: c.minOrderValue,
        maxDiscount: c.maxDiscount,
      });

      setCouponInput('');
      onAnnouncement?.(`Coupon ${c.code} applied.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Coupon validation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      void handleApplyCoupon();
    }
  };

  return (
    <div className="space-y-2">
      {couponNotice && (
        <div
          role="status"
          aria-live="polite"
          className="p-2.5 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-800 flex items-start justify-between gap-2"
        >
          <div className="flex items-start gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{couponNotice}</span>
          </div>
          <button
            type="button"
            onClick={clearCouponNotice}
            aria-label="Dismiss coupon notice"
            className="text-amber-700 hover:text-amber-900 p-0.5 rounded-sm focus-ring shrink-0"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {coupon ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between p-2.5 sm:p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs"
        >
          <div className="flex items-center gap-2 text-emerald-700 font-medium min-w-0">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              <strong>{coupon.code}</strong> (-{formatPrice(coupon.discountAmount)})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              removeCoupon();
              onAnnouncement?.('Coupon removed.');
            }}
            className="min-h-[36px] px-2 text-[#4A3E2D] hover:text-red-600 text-xs underline ml-2 focus-ring rounded-sm shrink-0"
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="space-y-1.5">
          {!compact && (
            <label htmlFor={inputId} className="block text-xs font-medium text-[#4A3E2D]">
              Coupon Code
            </label>
          )}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag
                className="w-4 h-4 text-[#7A694F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id={inputId}
                name="couponCode"
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-label={compact ? 'Coupon code' : undefined}
                placeholder={compact ? 'Coupon code (e.g. WELCOME10)' : 'e.g. WELCOME10'}
                value={couponInput}
                onKeyDown={handleInputKeyDown}
                onChange={(e) => {
                  setCouponInput(e.target.value.toUpperCase());
                  if (error) setError(null);
                }}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errorId : undefined}
                className={`w-full pl-9 pr-3 py-2 bg-[#FFFDF8] border border-[#DEC99C] rounded-md focus:border-[#9E7205] focus-ring text-[#231C10] uppercase ${
                  compact ? 'min-h-[40px] text-xs' : 'min-h-[44px] text-sm'
                }`}
              />
            </div>
            <button
              type="button"
              onClick={() => void handleApplyCoupon()}
              disabled={loading || !couponInput.trim()}
              className={`btn-secondary text-xs px-4 py-2 disabled:opacity-50 shrink-0 ${
                compact ? 'min-h-[40px]' : 'min-h-[44px]'
              }`}
            >
              {loading ? 'Applying...' : 'Apply'}
            </button>
          </div>
          {error && (
            <div
              id={errorId}
              role="alert"
              className="flex items-center gap-1.5 text-xs text-red-600"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

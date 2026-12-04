'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCartStore } from '@/store/cart-store';
import { useSiteSettings } from '@/hooks/use-site-settings';
import { useMounted } from '@/hooks/use-mounted';
import { calculateOrderTotals, formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { CouponControl } from '@/components/shop/CouponControl';
import {
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShoppingBag,
  ShieldCheck,
  Truck,
} from 'lucide-react';

export default function CartPage() {
  const mounted = useMounted();
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    coupon,
    getSubtotal,
  } = useCartStore();

  const {
    freeShippingThreshold,
    standardShippingCharge,
    gstEnabled,
    gstRatePercent,
    fetchSettings,
  } = useSiteSettings();

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const [confirmClearCart, setConfirmClearCart] = useState(false);
  const [cartAnnouncement, setCartAnnouncement] = useState('');

  const totalItemCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = getSubtotal();
  const discountAmount = coupon ? coupon.discountAmount : 0;

  const totals = calculateOrderTotals({
    subtotal,
    discount: discountAmount,
    freeShippingThreshold,
    standardShippingCharge,
    gstEnabled,
    gstRatePercent,
  });

  const shippingFee = items.length === 0 ? 0 : totals.shippingFee;
  const estimatedTax = items.length === 0 ? 0 : totals.tax;
  const total = items.length === 0 ? 0 : totals.total;

  const threshold = freeShippingThreshold ?? 500000;
  const remainingForFreeShipping = threshold > 0 ? Math.max(0, threshold - totals.discountedSubtotal) : 0;
  const freeShippingProgress =
    threshold > 0
      ? Math.min(100, Math.round((totals.discountedSubtotal / threshold) * 100))
      : 100;

  if (!mounted) {
    return (
      <div
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-pulse"
        aria-busy="true"
        aria-label="Loading shopping cart"
      >
        <div className="border-b border-slate-200 pb-4 flex items-baseline justify-between">
          <div className="h-8 w-52 bg-slate-200 rounded-md" />
          <div className="h-6 w-20 bg-slate-100 rounded-md" />
        </div>
        <div className="h-14 bg-slate-100 border border-slate-200 rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="h-32 bg-white border border-slate-200 rounded-lg" />
            <div className="h-32 bg-white border border-slate-200 rounded-lg" />
          </div>
          <div className="h-72 bg-white border border-slate-200 rounded-lg" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center mx-auto text-blue-600">
          <ShoppingBag className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Your cart is empty
          </h1>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Browse our collection of authentic Pichwai and devotional paintings from Nathdwara.
          </p>
        </div>
        <div>
          <Link href={PATHS.catalog()} className="btn-primary text-sm min-h-[44px] px-6">
            Browse Paintings
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <p className="sr-only" role="status" aria-live="polite">
        {cartAnnouncement}
      </p>

      <div className="border-b border-slate-200 pb-4 flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 lining-nums">
            Shopping Cart ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
          </h1>
        </div>
        {confirmClearCart ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600">Clear all items?</span>
            <button
              type="button"
              onClick={() => {
                clearCart();
                setConfirmClearCart(false);
                setCartAnnouncement('Shopping cart cleared.');
              }}
              className="min-h-[40px] px-3 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md focus-ring"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmClearCart(false)}
              className="btn-secondary min-h-[40px] px-3 text-xs"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClearCart(true)}
            className="min-h-[40px] px-3 text-xs font-medium text-slate-500 hover:text-red-600 focus-ring rounded-md"
          >
            Clear Cart
          </button>
        )}
      </div>

      {/* Free Shipping Progress Indicator */}
      <div className="bg-slate-50 px-5 py-4 border border-slate-200 rounded-lg space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          {threshold <= 0 || remainingForFreeShipping <= 0 ? (
            <p className="text-emerald-700 font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Free insured shipping unlocked!</span>
            </p>
          ) : (
            <p className="text-slate-700 flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
              <span>
                Add{' '}
                <span className="font-semibold text-slate-900">
                  {formatPrice(remainingForFreeShipping)}
                </span>{' '}
                more for free insured shipping across India
              </span>
            </p>
          )}
          {threshold > 0 && (
            <span className="text-xs font-semibold text-slate-600">{freeShippingProgress}%</span>
          )}
        </div>
        {threshold > 0 && (
          <div
            className="w-full bg-slate-200 h-2 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={freeShippingProgress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Free insured shipping progress"
          >
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                remainingForFreeShipping === 0 ? 'bg-emerald-600' : 'bg-blue-600'
              }`}
              style={{ width: `${freeShippingProgress}%` }}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 bg-white border border-slate-200 rounded-lg flex flex-col sm:flex-row gap-4 sm:gap-5 items-start sm:items-center"
            >
              <Link
                href={PATHS.product(item.slug)}
                className="relative w-24 h-28 shrink-0 bg-slate-50 border border-slate-200 overflow-hidden rounded-md focus-ring"
              >
                <Image
                  src={item.image || '/placeholder-artwork.svg'}
                  alt={item.title}
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </Link>

              <div className="flex-1 space-y-1 min-w-0">
                <Link
                  href={PATHS.product(item.slug)}
                  className="text-base font-semibold text-slate-900 hover:text-blue-600 line-clamp-1 focus-ring rounded-sm"
                >
                  {item.title}
                </Link>
                <p className="text-xs text-slate-600">
                  Size: <span className="font-medium text-slate-900 lining-nums">{item.size}</span> • Framing:{' '}
                  <span className="font-medium text-slate-900">{item.frame}</span>
                </p>
                <p className="text-sm font-semibold text-slate-900 pt-0.5 lining-nums tabular-nums">
                  {formatPrice(item.price)} <span className="text-xs font-normal text-slate-500">each</span>
                </p>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                <div className="flex items-center border border-slate-200 bg-white rounded-md">
                  <button
                    type="button"
                    onClick={() => {
                      const nextQty = item.quantity - 1;
                      updateQuantity(item.id, nextQty);
                      setCartAnnouncement(`Updated ${item.title} quantity to ${nextQty}.`);
                    }}
                    disabled={item.quantity <= 1}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 focus-ring transition-colors"
                    aria-label={`Decrease quantity for ${item.title}`}
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span
                    aria-label={`Quantity: ${item.quantity}`}
                    className="px-3 text-sm font-semibold text-slate-900 min-w-[2.25rem] text-center"
                  >
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const nextQty = item.quantity + 1;
                      updateQuantity(item.id, nextQty);
                      setCartAnnouncement(`Updated ${item.title} quantity to ${nextQty}.`);
                    }}
                    disabled={item.quantity >= item.maxStock}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-50 disabled:opacity-30 focus-ring transition-colors"
                    aria-label={`Increase quantity for ${item.title}`}
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-base text-slate-900 lining-nums tabular-nums">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeItem(item.id);
                      setCartAnnouncement(`Removed ${item.title} from cart.`);
                    }}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md focus-ring transition-colors"
                    aria-label={`Remove ${item.title} from cart`}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Order Summary */}
        <aside className="lg:sticky lg:top-20 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 border-b border-slate-200 pb-3">
              Order Summary
            </h2>

            <div className="space-y-2.5 text-sm text-slate-600">
              <div className="flex justify-between">
                <span className="lining-nums">
                  Subtotal ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
                </span>
                <span className="font-medium text-slate-900 lining-nums tabular-nums">
                  {formatPrice(subtotal)}
                </span>
              </div>

              {coupon && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Discount ({coupon.code})</span>
                  <span className="lining-nums tabular-nums">-{formatPrice(coupon.discountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between">
                <span>Insured Shipping</span>
                <span>
                  {shippingFee === 0 ? (
                    <span className="text-emerald-700 font-semibold">FREE</span>
                  ) : (
                    <span className="font-medium text-slate-900 lining-nums tabular-nums">
                      {formatPrice(shippingFee)}
                    </span>
                  )}
                </span>
              </div>

              {gstEnabled && (
                <div className="flex justify-between text-xs text-slate-500 lining-nums tabular-nums">
                  <span>GST ({gstRatePercent}% included)</span>
                  <span>{formatPrice(estimatedTax)}</span>
                </div>
              )}

              <div className="border-t border-slate-200 pt-3 flex justify-between text-base font-bold text-slate-900">
                <span>Total</span>
                <span className="lining-nums tabular-nums">{formatPrice(total)}</span>
              </div>
            </div>

            {/* Discount Coupon Form */}
            <div className="border-t border-slate-200 pt-4">
              <CouponControl onAnnouncement={setCartAnnouncement} />
            </div>

            <Link
              href={PATHS.checkout}
              className="w-full btn-primary min-h-[48px] text-sm py-3 text-center flex items-center justify-center gap-2"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

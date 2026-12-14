'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCartStore } from '@/store/cart-store';
import { useSiteSettings } from '@/hooks/use-site-settings';
import { useMounted } from '@/hooks/use-mounted';
import { calculateOrderTotals, formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { CouponControl } from '@/components/shop/CouponControl';
import { X, Trash2, Plus, Minus, ArrowRight, ShoppingBag } from 'lucide-react';

export function CartDrawer({
  initialStandardShippingCharge,
}: {
  initialStandardShippingCharge?: number;
} = {}) {
  const mounted = useMounted();
  const {
    items,
    coupon,
    isDrawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    getSubtotal,
  } = useCartStore();

  const { standardShippingCharge, gstEnabled, gstRatePercent, fetchSettings } = useSiteSettings();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pressedOutsideRef = useRef(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  useEffect(() => {
    if (typeof initialStandardShippingCharge === 'number') {
      useSiteSettings.setState({
        standardShippingCharge: initialStandardShippingCharge,
      });
    }
    fetchSettings();
  }, [fetchSettings, initialStandardShippingCharge]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isDrawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isDrawerOpen && dialog.open) {
      dialog.close();
    }
  }, [isDrawerOpen]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (!e.matches) setDrawerOpen(false);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [setDrawerOpen]);

  const displayItems = mounted ? items : [];
  const totalItemCount = displayItems.reduce((acc, i) => acc + i.quantity, 0);
  const activeCoupon = mounted ? coupon : null;
  const subtotal = mounted ? getSubtotal() : 0;
  const discountAmount = activeCoupon ? activeCoupon.discountAmount : 0;
  const totals = calculateOrderTotals({
    subtotal,
    discount: discountAmount,
    standardShippingCharge: standardShippingCharge ?? 19900,
    gstEnabled,
    gstRatePercent,
  });
  const shippingCharge = displayItems.length > 0 ? totals.shippingFee : 0;
  const estimatedTax = displayItems.length > 0 ? totals.tax : 0;
  const estimatedTotal = displayItems.length > 0 ? totals.total : 0;

  const handleDialogPointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    const sheet = sheetRef.current;
    pressedOutsideRef.current = Boolean(sheet && !sheet.contains(e.target as Node));
  };

  const handleDialogPointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    const sheet = sheetRef.current;
    if (pressedOutsideRef.current && sheet && !sheet.contains(e.target as Node)) {
      setDrawerOpen(false);
    }
    pressedOutsideRef.current = false;
  };

  const handleQuantityChange = (id: string, title: string, nextQty: number) => {
    updateQuantity(id, nextQty);
    setStatusAnnouncement(`Quantity for ${title} updated to ${nextQty}.`);
  };

  const handleRemoveItem = (id: string, title: string) => {
    removeItem(id);
    setStatusAnnouncement(`Removed ${title} from cart.`);
  };

  return (
    <dialog
      ref={dialogRef}
      id="cart-drawer"
      aria-labelledby="cart-drawer-title"
      onClose={() => setDrawerOpen(false)}
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
      className="gallery-drawer gallery-drawer--right"
    >
      <div
        ref={sheetRef}
        className="gallery-drawer-sheet w-screen max-w-md bg-white border-l border-slate-200 shadow-2xl flex flex-col"
      >
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {statusAnnouncement}
        </div>

        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-blue-600" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="text-base font-semibold text-slate-900 lining-nums">
              Your Cart ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => setDrawerOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 focus-ring rounded-md"
            aria-label="Close cart drawer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
          {displayItems.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-14 h-14 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center mx-auto text-blue-600">
                <ShoppingBag className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-base text-slate-900 font-semibold">Your cart is empty</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Explore authentic Pichwai paintings, sanctum portraits, and gold leaf works from Nathdwara.
              </p>
              <div className="pt-2">
                <Link
                  href={PATHS.catalog()}
                  onClick={() => setDrawerOpen(false)}
                  className="btn-primary text-xs py-2.5 px-5"
                >
                  Browse Paintings
                </Link>
              </div>
            </div>
          ) : (
            displayItems.map((item) => {
              const imageSrc = item.image?.trim() ? item.image : '/placeholder-artwork.svg';
              return (
              <div
                key={item.id}
                className="flex gap-3 p-3 bg-white border border-slate-200 rounded-lg"
              >
                <div className="relative w-20 h-24 shrink-0 bg-slate-50 border border-slate-200 overflow-hidden rounded-md">
                  <Image
                    src={imageSrc}
                    alt={item.title}
                    fill
                    unoptimized={imageSrc.toLowerCase().endsWith('.svg')}
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="flex items-start justify-between gap-1">
                      <Link
                        href={PATHS.product(item.slug)}
                        onClick={() => setDrawerOpen(false)}
                        className="text-sm font-semibold text-slate-900 hover:text-blue-600 line-clamp-1 focus-ring rounded-sm"
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id, item.title)}
                        className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center text-slate-400 hover:text-red-600 focus-ring rounded-md shrink-0"
                        aria-label={`Remove ${item.title} from cart`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.size} • {item.frame}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center border border-slate-200 bg-white rounded-md">
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(item.id, item.title, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 focus-ring"
                        aria-label={`Decrease quantity of ${item.title}`}
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="px-2 text-xs font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(item.id, item.title, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 focus-ring"
                        aria-label={`Increase quantity of ${item.title}`}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-semibold text-slate-900 lining-nums tabular-nums">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              );
            })
          )}
        </div>

        {/* Footer Summary & Checkout */}
        {displayItems.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-slate-200 bg-white space-y-3 pb-safe">
            <CouponControl compact onAnnouncement={setStatusAnnouncement} />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 lining-nums">
                  Subtotal ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
                </span>
                <span className="font-semibold text-slate-900 lining-nums tabular-nums">
                  {formatPrice(subtotal)}
                </span>
              </div>
              {activeCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
                  <span>Coupon ({activeCoupon.code})</span>
                  <span className="lining-nums tabular-nums">-{formatPrice(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Shipping</span>
                <span className="font-medium text-slate-900 lining-nums tabular-nums">
                  {formatPrice(shippingCharge)}
                </span>
              </div>
              {gstEnabled && (
                <div className="flex items-center justify-between text-[11px] text-slate-500 lining-nums tabular-nums">
                  <span>GST ({gstRatePercent}% included)</span>
                  <span>{formatPrice(estimatedTax)}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-sm pt-1 border-t border-slate-100">
                <span className="font-medium text-slate-900">Estimated Total</span>
                <span className="font-bold text-base text-slate-900 lining-nums tabular-nums">
                  {formatPrice(estimatedTotal)}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link
                href={PATHS.cart}
                onClick={() => setDrawerOpen(false)}
                className="btn-secondary text-xs min-h-[44px] text-center"
              >
                View Cart
              </Link>
              <Link
                href={PATHS.checkout}
                onClick={() => setDrawerOpen(false)}
                className="btn-primary text-xs min-h-[44px] text-center flex items-center justify-center gap-1.5"
              >
                <span>Checkout</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}

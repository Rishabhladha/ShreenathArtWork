'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useCartStore } from '@/store/cart-store';
import { useSiteSettings } from '@/hooks/use-site-settings';
import { useMounted } from '@/hooks/use-mounted';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { CouponControl } from '@/components/shop/CouponControl';
import { X, Trash2, Plus, Minus, ArrowRight, ShoppingBag, ShieldCheck } from 'lucide-react';

export function CartDrawer({
  initialFreeShippingThreshold,
}: {
  initialFreeShippingThreshold?: number;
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

  const { freeShippingThreshold, fetchSettings } = useSiteSettings();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pressedOutsideRef = useRef(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  useEffect(() => {
    if (typeof initialFreeShippingThreshold === 'number') {
      useSiteSettings.setState({
        freeShippingThreshold: initialFreeShippingThreshold,
        loaded: true,
      });
      return;
    }
    fetchSettings();
  }, [fetchSettings, initialFreeShippingThreshold]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isDrawerOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isDrawerOpen && dialog.open) {
      dialog.close();
    }
  }, [isDrawerOpen]);

  const displayItems = mounted ? items : [];
  const totalItemCount = displayItems.reduce((acc, i) => acc + i.quantity, 0);
  const activeCoupon = mounted ? coupon : null;
  const subtotal = mounted ? getSubtotal() : 0;
  const discountAmount = activeCoupon ? activeCoupon.discountAmount : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const threshold = freeShippingThreshold ?? 500000;
  const remainingForFreeShipping = threshold > 0 ? Math.max(0, threshold - discountedSubtotal) : 0;
  const freeShippingProgress =
    threshold > 0 ? Math.min(100, Math.round((discountedSubtotal / threshold) * 100)) : 100;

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
        className="gallery-drawer-sheet w-screen max-w-md bg-[#FFFDF8] border-l border-[#DEC99C] shadow-2xl flex flex-col"
      >
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {statusAnnouncement}
        </div>

        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#DEC99C] flex items-center justify-between bg-[#FFFDF8]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#8C6205]" aria-hidden="true" />
            <h2 id="cart-drawer-title" className="text-base font-semibold text-[#231C10] lining-nums">
              Your Cart ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
            </h2>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => setDrawerOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7A694F] hover:text-[#231C10] focus-ring rounded-md"
            aria-label="Close cart drawer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Free Shipping Progress Bar */}
        {displayItems.length > 0 && (
          <div className="bg-[#F5EFE0] px-4 py-3 border-b border-[#DEC99C] space-y-2">
            <div className="flex items-center justify-between text-xs gap-2">
              {threshold <= 0 || remainingForFreeShipping <= 0 ? (
                <p className="text-emerald-700 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Free insured shipping unlocked</span>
                </p>
              ) : (
                <p className="text-[#4A3E2D]">
                  Add{' '}
                  <span className="font-semibold text-[#231C10]">
                    {formatPrice(remainingForFreeShipping)}
                  </span>{' '}
                  more for free shipping
                </p>
              )}
              {threshold > 0 && (
                <span className="text-[11px] font-semibold text-[#4A3E2D] shrink-0">
                  {freeShippingProgress}%
                </span>
              )}
            </div>
            {threshold > 0 && (
              <div
                role="progressbar"
                aria-label="Free insured shipping threshold progress"
                aria-valuenow={freeShippingProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full bg-[#E8DAC0] h-1.5 rounded-full overflow-hidden"
              >
                <div
                  className="bg-[#9E7205] h-full transition-all duration-300 rounded-full"
                  style={{ width: `${freeShippingProgress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Items List */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3">
          {displayItems.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <div className="w-14 h-14 rounded-full bg-[#F8EED3] border border-[#DEC99C] flex items-center justify-center mx-auto text-[#8C6205]">
                <ShoppingBag className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="text-base text-[#231C10] font-semibold">Your cart is empty</p>
              <p className="text-xs text-[#7A694F] max-w-xs mx-auto leading-relaxed">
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
            displayItems.map((item) => (
              <div
                key={item.id}
                className="flex gap-3 p-3 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg"
              >
                <div className="relative w-20 h-24 shrink-0 bg-[#F5EFE0] border border-[#DEC99C] overflow-hidden rounded-md">
                  <Image
                    src={item.image?.trim() ? item.image : '/placeholder-artwork.svg'}
                    alt={item.title}
                    fill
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
                        className="text-sm font-semibold text-[#231C10] hover:text-[#8C6205] line-clamp-1 focus-ring rounded-sm"
                      >
                        {item.title}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.id, item.title)}
                        className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center text-[#7A694F] hover:text-red-600 focus-ring rounded-md shrink-0"
                        aria-label={`Remove ${item.title} from cart`}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs text-[#7A694F] mt-0.5">
                      {item.size} • {item.frame}
                    </p>
                  </div>

                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#E8DAC0]">
                    <div className="flex items-center border border-[#DEC99C] bg-[#FFFDF8] rounded-md">
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(item.id, item.title, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#4A3E2D] hover:text-[#231C10] disabled:opacity-30 focus-ring"
                        aria-label={`Decrease quantity of ${item.title}`}
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="px-2 text-xs font-semibold text-[#231C10]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuantityChange(item.id, item.title, item.quantity + 1)}
                        disabled={item.quantity >= item.maxStock}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center text-[#4A3E2D] hover:text-[#231C10] disabled:opacity-30 focus-ring"
                        aria-label={`Increase quantity of ${item.title}`}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-semibold text-[#231C10] lining-nums tabular-nums">
                        {formatPrice(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer Summary & Checkout */}
        {displayItems.length > 0 && (
          <div className="p-4 sm:p-5 border-t border-[#DEC99C] bg-[#FFFDF8] space-y-3 pb-safe">
            <CouponControl compact onAnnouncement={setStatusAnnouncement} />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#4A3E2D] lining-nums">
                  Subtotal ({totalItemCount} {totalItemCount === 1 ? 'item' : 'items'})
                </span>
                <span className="font-semibold text-[#231C10] lining-nums tabular-nums">
                  {formatPrice(subtotal)}
                </span>
              </div>
              {activeCoupon && (
                <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
                  <span>Coupon ({activeCoupon.code})</span>
                  <span className="lining-nums tabular-nums">-{formatPrice(discountAmount)}</span>
                </div>
              )}
              {activeCoupon && (
                <div className="flex items-center justify-between text-sm pt-1 border-t border-[#E8DAC0]">
                  <span className="font-medium text-[#231C10]">Estimated Total</span>
                  <span className="font-bold text-base text-[#231C10] lining-nums tabular-nums">
                    {formatPrice(discountedSubtotal)}
                  </span>
                </div>
              )}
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

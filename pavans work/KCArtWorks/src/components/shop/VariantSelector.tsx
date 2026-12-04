'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';
import { useMounted } from '@/hooks/use-mounted';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { trackActivity } from '@/lib/telemetry';
import { ShoppingBag, Zap, Check, AlertCircle, Heart, ArrowRight } from 'lucide-react';

export interface VariantData {
  id: string;
  size: string;
  frame: string;
  price: number;
  mrp?: number | null;
  sku: string;
  stock: number;
  isDefault: boolean;
}

interface VariantSelectorProps {
  productId: string;
  title: string;
  slug: string;
  image: string;
  medium?: string;
  dimensions?: string;
  variants: VariantData[];
}

function formatVariantDimensions(size?: string, fallback?: string): string {
  if (!size) return fallback || 'Custom Dimensions';
  const match = size.trim().match(/^(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:in|inches)?$/i);
  if (!match) return size;
  const widthIn = Number(match[1]);
  const heightIn = Number(match[2]);
  if (!Number.isFinite(widthIn) || !Number.isFinite(heightIn)) return size;
  const widthCm = Math.round(widthIn * 2.54);
  const heightCm = Math.round(heightIn * 2.54);
  return `${widthIn} x ${heightIn} in (${widthCm} x ${heightCm} cm)`;
}

export function VariantSelector({
  productId,
  title,
  slug,
  image,
  medium,
  dimensions,
  variants,
}: VariantSelectorProps) {
  const router = useRouter();
  const mounted = useMounted();
  const addItem = useCartStore((state) => state.addItem);
  const setDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const { isInWishlist, addItem: addWishlistItem, removeItem: removeWishlistItem } =
    useWishlistStore();
  const wishlisted = mounted && isInWishlist(productId);

  const sizes = Array.from(new Set(variants.map((v) => v.size)));
  const frames = Array.from(new Set(variants.map((v) => v.frame)));

  const defaultVar =
    variants.find((v) => v.isDefault && v.stock > 0) ||
    variants.find((v) => v.stock > 0) ||
    variants.find((v) => v.isDefault) ||
    variants[0];
  const [selectedSize, setSelectedSize] = useState<string>(defaultVar?.size || sizes[0]);
  const [selectedFrame, setSelectedFrame] = useState<string>(defaultVar?.frame || frames[0]);
  const [quantity, setQuantity] = useState<number>(1);
  const [addedAnimation, setAddedAnimation] = useState<boolean>(false);
  const [variantSwitchNote, setVariantSwitchNote] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>('');

  const handleSelectSize = (size: string) => {
    setSelectedSize(size);
    setQuantity(1);
    const inStockWithCurrentFrame = variants.find(
      (v) => v.size === size && v.frame === selectedFrame && v.stock > 0
    );
    if (!inStockWithCurrentFrame) {
      const compatibleInStock = variants.find((v) => v.size === size && v.stock > 0);
      const fallbackVariant = compatibleInStock || variants.find((v) => v.size === size);
      if (fallbackVariant && fallbackVariant.frame !== selectedFrame) {
        setSelectedFrame(fallbackVariant.frame);
        const msg = `Framing adjusted to ${fallbackVariant.frame} for ${size}.`;
        setVariantSwitchNote(msg);
        setStatusAnnouncement(msg);
        return;
      }
    }
    setVariantSwitchNote(null);
  };

  const handleSelectFrame = (frame: string) => {
    setSelectedFrame(frame);
    setQuantity(1);
    const inStockWithCurrentSize = variants.find(
      (v) => v.size === selectedSize && v.frame === frame && v.stock > 0
    );
    if (!inStockWithCurrentSize) {
      const compatibleInStock = variants.find((v) => v.frame === frame && v.stock > 0);
      const fallbackVariant = compatibleInStock || variants.find((v) => v.frame === frame);
      if (fallbackVariant && fallbackVariant.size !== selectedSize) {
        setSelectedSize(fallbackVariant.size);
        const msg = `Size adjusted to ${fallbackVariant.size} for ${frame}.`;
        setVariantSwitchNote(msg);
        setStatusAnnouncement(msg);
        return;
      }
    }
    setVariantSwitchNote(null);
  };

  const toggleWishlist = () => {
    if (wishlisted) {
      removeWishlistItem(productId);
      setStatusAnnouncement(`Removed ${title} from saved paintings.`);
    } else {
      addWishlistItem({
        productId,
        title,
        slug,
        price: currentVariant?.price ?? defaultVar?.price ?? 0,
        image,
      });
      setStatusAnnouncement(`Saved ${title} to your wishlist.`);
    }
  };

  const currentVariant = variants.find(
    (v) => v.size === selectedSize && v.frame === selectedFrame
  );

  const isOutOfStock = !currentVariant || currentVariant.stock <= 0;

  const savingsPercent =
    currentVariant?.mrp && currentVariant.mrp > currentVariant.price
      ? Math.round(((currentVariant.mrp - currentVariant.price) / currentVariant.mrp) * 100)
      : 0;

  const updateQuantity = (nextQty: number) => {
    setQuantity(nextQty);
    setStatusAnnouncement(`Quantity updated to ${nextQty}.`);
  };

  const commitVariantToCart = () => {
    if (!currentVariant || isOutOfStock) return false;
    addItem({
      productId,
      variantId: currentVariant.id,
      title,
      slug,
      image,
      size: currentVariant.size,
      frame: currentVariant.frame,
      price: currentVariant.price,
      mrp: currentVariant.mrp,
      quantity,
      maxStock: currentVariant.stock,
    });
    trackActivity('ADD_TO_CART', {
      productId,
      variantId: currentVariant.id,
      title,
      price: currentVariant.price,
      quantity,
    });
    return true;
  };

  const handleAddToCart = () => {
    if (!commitVariantToCart() || !currentVariant) return;
    setAddedAnimation(true);
    setDrawerOpen(true);
    setStatusAnnouncement(
      `Added ${quantity} ${title} (${currentVariant.size}, ${currentVariant.frame}) to your cart.`
    );
    setTimeout(() => setAddedAnimation(false), 2000);
  };

  const handleBuyNow = () => {
    if (!commitVariantToCart()) return;
    router.push('/checkout');
  };

  return (
    <div className="space-y-5 pt-1">
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {statusAnnouncement}
      </div>

      {/* Price Card */}
      <div className="space-y-1.5 p-4 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-2xl sm:text-3xl font-bold text-[#231C10] lining-nums tabular-nums">
              {currentVariant ? formatPrice(currentVariant.price) : 'Unavailable'}
            </span>
            {currentVariant?.mrp && currentVariant.mrp > currentVariant.price && (
              <span className="text-base text-[#7A694F] line-through lining-nums tabular-nums">
                {formatPrice(currentVariant.mrp)}
              </span>
            )}
            {savingsPercent > 0 && (
              <span className="px-2 py-0.5 bg-[#F8EED3] border border-[#DEC99C] text-[#8C6205] text-xs font-semibold rounded-md lining-nums">
                Save {savingsPercent}%
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={toggleWishlist}
            aria-pressed={wishlisted}
            aria-label={wishlisted ? `Remove ${title} from wishlist` : `Save ${title} to wishlist`}
            className={`min-h-[40px] px-3 py-1.5 rounded-md border text-xs font-medium inline-flex items-center gap-1.5 transition-colors focus-ring shrink-0 ${
              wishlisted
                ? 'bg-[#9E7205] border-[#9E7205] text-white'
                : 'bg-[#FFFDF8] border-[#DEC99C] text-[#4A3E2D] hover:text-[#8C6205] hover:border-[#B8860B]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${wishlisted ? 'fill-white text-white' : ''}`} aria-hidden="true" />
            <span>{wishlisted ? 'Saved' : 'Save'}</span>
          </button>
        </div>
        <p className="text-xs text-[#7A694F]">
          Taxes included
        </p>
      </div>

      {/* Size Selector */}
      {sizes.length > 1 && (
        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-wider text-[#7A694F]">
            Size
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Artwork size">
            {sizes.map((size) => {
              const isSelected = size === selectedSize;
              const isAvailable = variants.some((v) => v.size === size && v.stock > 0);
              return (
                <button
                  key={size}
                  type="button"
                  disabled={!isAvailable}
                  aria-disabled={!isAvailable}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectSize(size)}
                  className={`min-h-[44px] min-w-[64px] px-4 py-2 text-xs rounded-md border transition-colors focus-ring inline-flex items-center gap-1.5 lining-nums ${
                    !isAvailable
                      ? 'border-[#DEC99C] bg-[#F5EFE0] text-[#7A694F] cursor-not-allowed'
                      : isSelected
                      ? 'border-[#9E7205] bg-[#F8EED3] text-[#8C6205] font-semibold'
                      : 'border-[#DEC99C] bg-[#FFFDF8] text-[#2E2518] hover:border-[#C59B27]'
                  }`}
                >
                  {isSelected && isAvailable && (
                    <Check className="w-3.5 h-3.5 text-[#8C6205] shrink-0" aria-hidden="true" />
                  )}
                  <span>{size}</span>
                  {!isAvailable && (
                    <span className="text-[10px] text-[#7A694F]">(Out)</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Frame Selector */}
      {frames.length > 1 && (
        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-wider text-[#7A694F]">
            Frame
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Framing selection">
            {frames.map((frame) => {
              const isSelected = frame === selectedFrame;
              const inStockForSize = variants.some(
                (v) => v.size === selectedSize && v.frame === frame && v.stock > 0
              );
              const otherAvailableVariant = !inStockForSize
                ? variants.find((v) => v.frame === frame && v.stock > 0)
                : undefined;
              const isAvailableAnywhere = inStockForSize || Boolean(otherAvailableVariant);
              return (
                <button
                  key={frame}
                  type="button"
                  disabled={!isAvailableAnywhere}
                  aria-disabled={!isAvailableAnywhere}
                  aria-pressed={isSelected}
                  title={
                    otherAvailableVariant
                      ? `Available in ${otherAvailableVariant.size}`
                      : undefined
                  }
                  onClick={() => handleSelectFrame(frame)}
                  className={`min-h-[44px] min-w-[64px] px-4 py-2 text-xs rounded-md border transition-colors focus-ring inline-flex items-center gap-1.5 lining-nums ${
                    !isAvailableAnywhere
                      ? 'border-[#DEC99C] bg-[#F5EFE0] text-[#7A694F] cursor-not-allowed'
                      : isSelected
                      ? 'border-[#9E7205] bg-[#F8EED3] text-[#8C6205] font-semibold'
                      : 'border-[#DEC99C] bg-[#FFFDF8] text-[#2E2518] hover:border-[#C59B27]'
                  }`}
                >
                  {isSelected && isAvailableAnywhere && (
                    <Check className="w-3.5 h-3.5 text-[#8C6205] shrink-0" aria-hidden="true" />
                  )}
                  <span>{frame}</span>
                  {!isAvailableAnywhere ? (
                    <span className="text-[10px] text-[#7A694F]">(Out)</span>
                  ) : (
                    otherAvailableVariant && (
                      <span className="text-[10px] text-[#7A694F]">
                        ({otherAvailableVariant.size})
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Variant Auto-Adjustment Notice */}
      {variantSwitchNote && (
        <p
          role="status"
          className="text-xs text-[#8C6205] bg-[#F8EED3] border border-[#DEC99C] rounded-md px-3 py-2"
        >
          {variantSwitchNote}
        </p>
      )}

      {/* Availability */}
      <div className="text-xs">
        {!currentVariant ? (
          <div className="flex items-center gap-2 text-red-700 p-3 bg-red-50 border border-red-200 rounded-md">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>This size and frame combination is unavailable. Choose another option.</span>
          </div>
        ) : isOutOfStock ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-amber-800 p-3 bg-amber-50 border border-amber-200 rounded-md">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Currently out of stock.</span>
            </div>
            <Link
              href={`${PATHS.customOrder}?artwork=${encodeURIComponent(title)}`}
              className="inline-flex items-center gap-1 font-semibold text-amber-900 underline hover:text-[#7D5903] focus-ring rounded-sm"
            >
              <span>Request a custom commission</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-emerald-700 font-medium p-3 bg-emerald-50 border border-emerald-200 rounded-md">
            <Check className="w-4 h-4 shrink-0" />
            <span>In stock ({currentVariant.stock} ready to ship)</span>
          </div>
        )}
      </div>

      {/* Quantity & Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        {!isOutOfStock && (
          <div className="flex items-center justify-between sm:justify-start border border-[#DEC99C] bg-[#FFFDF8] rounded-md">
            <button
              type="button"
              onClick={() => updateQuantity(Math.max(1, quantity - 1))}
              disabled={quantity <= 1}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center text-[#4A3E2D] hover:text-[#231C10] disabled:opacity-30 focus-ring"
              aria-label="Decrease quantity"
            >
              -
            </button>
            <span className="px-4 text-sm font-semibold text-[#231C10] lining-nums tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => updateQuantity(Math.min(currentVariant.stock, quantity + 1))}
              disabled={quantity >= currentVariant.stock}
              className="min-h-[48px] min-w-[48px] flex items-center justify-center text-[#4A3E2D] hover:text-[#231C10] disabled:opacity-30 focus-ring"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className="flex-1 btn-secondary min-h-[48px] py-3 text-sm font-medium flex items-center justify-center gap-2 border-[#9E7205] text-[#8C6205] hover:bg-[#F8EED3] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {addedAnimation ? <Check className="w-4 h-4 text-[#8C6205]" /> : <ShoppingBag className="w-4 h-4 text-[#8C6205]" />}
          <span>{addedAnimation ? 'Added to Cart' : 'Add to Cart'}</span>
        </button>

        <button
          type="button"
          onClick={handleBuyNow}
          disabled={isOutOfStock}
          className="flex-1 btn-primary min-h-[48px] py-3 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Zap className="w-4 h-4" />
          <span>Buy Now</span>
        </button>
      </div>

      {/* Specifications */}
      <div className="border-t border-[#DEC99C] pt-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#231C10]">
          Specifications
        </h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs p-4 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg">
          {medium && (
            <div>
              <dt className="text-[#7A694F]">Medium</dt>
              <dd className="font-medium text-[#231C10] mt-0.5">{medium}</dd>
            </div>
          )}
          <div>
            <dt className="text-[#7A694F]">Dimensions</dt>
            <dd className="font-medium text-[#231C10] mt-0.5 lining-nums tabular-nums">
              {formatVariantDimensions(currentVariant?.size, dimensions)}
            </dd>
          </div>
          <div>
            <dt className="text-[#7A694F]">Framing</dt>
            <dd className="font-medium text-[#231C10] mt-0.5">
              {currentVariant?.frame || 'Standard Gallery Presentation'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7A694F]">SKU</dt>
            <dd className="font-medium text-[#231C10] mt-0.5 lining-nums tabular-nums">
              {currentVariant?.sku || 'N/A'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7A694F]">Packaging</dt>
            <dd className="font-medium text-[#231C10] mt-0.5">
              {currentVariant?.frame.toLowerCase().includes('unframed') ||
              currentVariant?.frame.toLowerCase().includes('rolled')
                ? 'Protective tube • 5–7 business days'
                : 'Wooden crate • 5–7 business days'}
            </dd>
          </div>
          <div>
            <dt className="text-[#7A694F]">Origin</dt>
            <dd className="font-medium text-[#231C10] mt-0.5">
              Nathdwara, Rajasthan
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

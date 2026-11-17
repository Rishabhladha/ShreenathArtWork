'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCartStore } from '@/store/cart-store';
import { formatPrice } from '@/lib/money';
import { trackActivity } from '@/lib/telemetry';
import { ShoppingBag, Zap, Share2, Check, AlertCircle, Bell } from 'lucide-react';
import { PincodeEstimator } from './PincodeEstimator';
import { BackInStockModal } from './BackInStockModal';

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
  variants: VariantData[];
}

export function VariantSelector({
  productId,
  title,
  slug,
  image,
  variants,
}: VariantSelectorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const addItem = useCartStore((state) => state.addItem);
  const setCartDrawerOpen = useCartStore((state) => state.setDrawerOpen);

  const sizes = Array.from(new Set(variants.map((v) => v.size)));
  const frames = Array.from(new Set(variants.map((v) => v.frame)));

  const defaultVar = variants.find((v) => v.isDefault) || variants[0];

  // Initialize from searchParams if present, else default
  const paramSize = searchParams.get('size');
  const paramFrame = searchParams.get('frame');

  const initialSize = paramSize && sizes.includes(paramSize) ? paramSize : defaultVar?.size || sizes[0];
  const initialFrame = paramFrame && frames.includes(paramFrame) ? paramFrame : defaultVar?.frame || frames[0];

  const [selectedSize, setSelectedSize] = useState<string>(initialSize);
  const [selectedFrame, setSelectedFrame] = useState<string>(initialFrame);
  const [quantity, setQuantity] = useState<number>(1);
  const [copied, setCopied] = useState<boolean>(false);
  const [addedAnimation, setAddedAnimation] = useState<boolean>(false);
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);

  // Sync URL query parameters without scroll
  const updateUrlParams = (newSize: string, newFrame: string) => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.set('size', newSize);
      params.set('frame', newFrame);
      window.history.replaceState(null, '', `?${params.toString()}`);
    }
  };

  const handleSelectSize = (size: string) => {
    setSelectedSize(size);
    const hasCurrentFrame = variants.some((v) => v.size === size && v.frame === selectedFrame);
    let targetFrame = selectedFrame;
    if (!hasCurrentFrame) {
      const compatible = variants.find((v) => v.size === size);
      if (compatible) {
        targetFrame = compatible.frame;
        setSelectedFrame(compatible.frame);
      }
    }
    updateUrlParams(size, targetFrame);
  };

  const handleSelectFrame = (frame: string) => {
    setSelectedFrame(frame);
    const hasCurrentSize = variants.some((v) => v.size === selectedSize && v.frame === frame);
    let targetSize = selectedSize;
    if (!hasCurrentSize) {
      const compatible = variants.find((v) => v.frame === frame);
      if (compatible) {
        targetSize = compatible.size;
        setSelectedSize(compatible.size);
      }
    }
    updateUrlParams(targetSize, frame);
  };

  // Current variant
  const currentVariant = variants.find(
    (v) => v.size === selectedSize && v.frame === selectedFrame
  );

  const isOutOfStock = !currentVariant || currentVariant.stock <= 0;

  const handleAddToCart = () => {
    if (!currentVariant || isOutOfStock) return;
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
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 2000);
    setCartDrawerOpen(true);
  };

  const handleBuyNow = () => {
    if (!currentVariant || isOutOfStock) return;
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
    router.push('/checkout');
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6 pt-2">
      {/* Price & SKU Box */}
      <div className="space-y-1.5 p-4 bg-white border border-[#D9CDB8] rounded-sm shadow-xs">
        <div className="flex items-baseline gap-3">
          <span className="font-serif text-3xl sm:text-4xl font-bold text-[#1A1613]">
            {currentVariant ? formatPrice(currentVariant.price) : 'Unavailable'}
          </span>
          {currentVariant?.mrp && currentVariant.mrp > currentVariant.price && (
            <span className="text-base text-[#8A8175] line-through font-mono">
              {formatPrice(currentVariant.mrp)}
            </span>
          )}
        </div>
        <p className="text-xs text-[#8A8175]">
          SKU: <span className="font-medium text-[#1A1613] font-mono">{currentVariant?.sku || 'N/A'}</span> • Inclusive of all taxes & framing
        </p>
      </div>

      {/* Size Option Selector */}
      {sizes.length > 1 && (
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1613]">
            Select Artwork Size (Inches)
          </label>
          <div className="flex flex-wrap gap-2.5">
            {sizes.map((size) => {
              const isSelected = size === selectedSize;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => handleSelectSize(size)}
                  className={`min-h-[44px] min-w-[56px] px-4 py-2.5 text-xs rounded-xs border transition-all focus-ring ${
                    isSelected
                      ? 'border-[#1A1613] bg-[#1A1613] text-white font-semibold shadow-xs'
                      : 'border-[#D9CDB8] bg-white text-[#1A1613] hover:border-[#B58A3C] hover:bg-[#FBF8F3]'
                  }`}
                >
                  {size}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Frame Option Selector */}
      {frames.length > 1 && (
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#1A1613]">
            Framing Selection
          </label>
          <div className="flex flex-wrap gap-2.5">
            {frames.map((frame) => {
              const isSelected = frame === selectedFrame;
              const isAvailable = variants.some((v) => v.size === selectedSize && v.frame === frame);
              return (
                <button
                  key={frame}
                  type="button"
                  onClick={() => handleSelectFrame(frame)}
                  className={`min-h-[44px] min-w-[64px] px-4 py-2.5 text-xs rounded-xs border transition-all focus-ring ${
                    isSelected
                      ? 'border-[#1A1613] bg-[#1A1613] text-white font-semibold shadow-xs'
                      : isAvailable
                      ? 'border-[#D9CDB8] bg-white text-[#1A1613] hover:border-[#B58A3C] hover:bg-[#FBF8F3]'
                      : 'border-[#D9CDB8]/50 bg-[#EDE6DA] text-[#8A8175] line-through'
                  }`}
                >
                  {frame}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Stock Availability indicator / Restock notify button */}
      <div className="text-xs">
        {!currentVariant ? (
          <div className="flex items-center gap-2 text-[#A63A2B] p-3 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>This size and framing combination is not currently available. Please select another variant.</span>
          </div>
        ) : isOutOfStock ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-[#EDE6DA] border border-[#D9CDB8] rounded-xs">
            <div className="flex items-center gap-2 text-[#8C6A2A]">
              <AlertCircle className="w-4 h-4 shrink-0 text-[#B58A3C]" />
              <span>Currently out of stock. Handmade painting in artist queue.</span>
            </div>
            <button
              type="button"
              onClick={() => setNotifyModalOpen(true)}
              className="btn-secondary text-xs py-1.5 px-3.5 flex items-center gap-1.5 self-start sm:self-center"
            >
              <Bell className="w-3.5 h-3.5 text-[#B58A3C]" />
              <span>Notify When Available</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[#4F6B57] font-medium p-3 bg-[#4F6B57]/10 border border-[#4F6B57]/30 rounded-xs">
            <Check className="w-4 h-4 shrink-0 text-[#4F6B57]" />
            <span>
              In stock at Nathdwara studio ({currentVariant.stock} available for immediate packaging)
            </span>
          </div>
        )}
      </div>

      {/* Quantity & CTA Buttons */}
      <div className="space-y-3 pt-2">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Quantity Selector */}
          {!isOutOfStock && (
            <div className="flex items-center justify-between sm:justify-start border border-[#D9CDB8] bg-white rounded-xs">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5C554C] hover:text-[#1A1613] disabled:opacity-30 focus-ring"
                aria-label="Decrease quantity"
              >
                -
              </button>
              <span className="px-3 text-xs font-semibold text-[#1A1613] font-mono">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) =>
                    currentVariant ? Math.min(currentVariant.stock, q + 1) : q + 1
                  )
                }
                disabled={currentVariant ? quantity >= currentVariant.stock : true}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#5C554C] hover:text-[#1A1613] disabled:opacity-30 focus-ring"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          )}

          {/* Add to Cart Button */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock}
            className="flex-1 btn-primary min-h-[44px] text-xs py-3 px-6 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>{addedAnimation ? 'Added to Cart!' : 'Add to Collection'}</span>
          </button>

          {/* Buy Now Direct Button */}
          <button
            type="button"
            onClick={handleBuyNow}
            disabled={isOutOfStock}
            className="btn-secondary min-h-[44px] text-xs py-3 px-6 flex items-center justify-center gap-2 disabled:opacity-40"
          >
            <Zap className="w-4 h-4 text-[#B58A3C]" />
            <span>Instant Buy</span>
          </button>
        </div>

        {/* Share Button */}
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={handleShare}
            className="text-xs text-[#8A8175] hover:text-[#1A1613] flex items-center gap-1.5 focus-ring"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{copied ? 'Link Copied to Clipboard!' : 'Share this Artwork'}</span>
          </button>
        </div>
      </div>

      {/* 6-Digit Indian Pincode Delivery Estimator */}
      <PincodeEstimator />

      {/* Restock Notification Modal */}
      {currentVariant && (
        <BackInStockModal
          isOpen={notifyModalOpen}
          onClose={() => setNotifyModalOpen(false)}
          variantId={currentVariant.id}
          artworkTitle={title}
          size={selectedSize}
          frame={selectedFrame}
        />
      )}

      {/* Sticky Mobile Bottom Bar (visible on mobile screens) */}
      <div className="fixed sm:hidden bottom-0 inset-x-0 bg-white border-t border-[#D9CDB8] p-3 shadow-lg z-30 flex items-center justify-between gap-3">
        <div>
          <span className="text-[10px] text-[#8A8175] block font-mono">
            {selectedSize} • {selectedFrame}
          </span>
          <span className="font-serif font-bold text-sm text-[#1A1613]">
            {currentVariant ? formatPrice(currentVariant.price) : 'Unavailable'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleAddToCart}
          disabled={isOutOfStock}
          className="btn-primary text-xs py-2.5 px-5 flex items-center gap-1.5 disabled:opacity-50"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>{isOutOfStock ? 'Sold Out' : 'Add to Cart'}</span>
        </button>
      </div>
    </div>
  );
}

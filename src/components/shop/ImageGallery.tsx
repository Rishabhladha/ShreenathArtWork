'use client';

import React, { useId, useRef, useState } from 'react';
import Image from 'next/image';
import { useDialogLightDismiss } from '@/hooks/use-dialog-light-dismiss';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, X } from 'lucide-react';

interface ImageGalleryProps {
  title: string;
  images: Array<{
    id?: string;
    url: string;
    altText: string;
    isPrimary?: boolean;
  }>;
}

export function ImageGallery({ title, images }: ImageGalleryProps) {
  const imageList =
    images.length > 0
      ? images
      : [{ url: '/placeholder-artwork.svg', altText: `${title} - Artwork preview unavailable` }];

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const touchStartXRef = useRef<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialogTitleId = useId();

  useDialogLightDismiss(dialogRef);

  const totalImages = imageList.length;
  const activeImage = imageList[activeIndex] || imageList[0];
  const activeUrl = failedUrls[activeImage.url] ? '/placeholder-artwork.svg' : activeImage.url;

  const selectImage = (index: number) => {
    const normalized = ((index % totalImages) + totalImages) % totalImages;
    setActiveIndex(normalized);
    setIsZoomed(false);
  };

  const handlePrev = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    selectImage(activeIndex - 1);
  };

  const handleNext = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    selectImage(activeIndex + 1);
  };

  const handleImageError = (url: string) => {
    setFailedUrls((prev) => ({ ...prev, [url]: true }));
  };

  const openLightbox = () => {
    setIsZoomed(false);
    setZoomOrigin({ x: 50, y: 50 });
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeLightbox = () => {
    setIsZoomed(false);
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (totalImages <= 1 || isZoomed) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (totalImages <= 1 || isZoomed || touchStartXRef.current === null) {
      touchStartXRef.current = null;
      return;
    }
    const endX = e.changedTouches[0]?.clientX;
    if (typeof endX === 'number') {
      const deltaX = endX - touchStartXRef.current;
      if (Math.abs(deltaX) > 45) {
        if (deltaX < 0) handleNext();
        else handlePrev();
      }
    }
    touchStartXRef.current = null;
  };

  const handleLightboxPointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const toggleZoom = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) {
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width && rect.height) {
        const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
        const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
        setZoomOrigin({ x, y });
      }
    }
    setIsZoomed((prev) => !prev);
  };

  const handleDialogKeyDown = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (totalImages <= 1) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    }
  };

  return (
    <div className="space-y-3">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative aspect-[4/5] bg-slate-50 border border-slate-200 rounded-lg overflow-hidden group touch-pan-y"
      >
        <Image
          key={activeUrl}
          src={activeUrl}
          alt={activeImage.altText || title}
          fill
          unoptimized={activeUrl.toLowerCase().endsWith('.svg')}
          priority={true}
          fetchPriority="high"
          quality={85}
          sizes="(max-width: 640px) calc(100vw - 3rem), (max-width: 1024px) calc(100vw - 5rem), 560px"
          className="object-contain bg-white"
          onError={() => handleImageError(activeImage.url)}
        />

        {totalImages > 1 && (
          <div className="absolute top-3 left-3 px-2.5 py-1 bg-slate-900/80 text-white text-[11px] font-medium rounded-md z-10">
            {activeIndex + 1} / {totalImages}
          </div>
        )}

        {totalImages > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous artwork photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/95 border border-slate-200 rounded-md text-slate-700 hover:text-blue-600 hover:border-blue-500 transition-colors focus-ring z-10 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next artwork photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/95 border border-slate-200 rounded-md text-slate-700 hover:text-blue-600 hover:border-blue-500 transition-colors focus-ring z-10 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        <button
          type="button"
          onClick={openLightbox}
          className="absolute bottom-3 right-3 min-h-[44px] min-w-[44px] px-3 flex items-center justify-center gap-1.5 bg-white/95 border border-slate-200 rounded-md text-slate-700 hover:text-blue-600 hover:border-blue-500 transition-colors focus-ring z-10"
          aria-label="Inspect artwork in full screen"
        >
          <ZoomIn className="w-4 h-4" />
          <span className="text-xs font-medium hidden sm:inline">Zoom</span>
        </button>
      </div>

      {totalImages > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {imageList.map((img, idx) => {
            const thumbUrl = failedUrls[img.url] ? '/placeholder-artwork.svg' : img.url;
            const isSelected = idx === activeIndex;
            return (
              <button
                key={img.id || idx}
                type="button"
                onClick={() => selectImage(idx)}
                aria-pressed={isSelected}
                aria-label={`View photo ${idx + 1} of ${totalImages}`}
                className={`relative w-20 h-20 shrink-0 bg-slate-50 rounded-md overflow-hidden border-2 transition-colors focus-ring ${
                  isSelected
                    ? 'border-blue-600'
                    : 'border-slate-200 hover:border-blue-400 opacity-80 hover:opacity-100'
                }`}
              >
                <Image
                  src={thumbUrl}
                  alt={img.altText || `${title} thumbnail ${idx + 1}`}
                  fill
                  unoptimized={thumbUrl.toLowerCase().endsWith('.svg')}
                  quality={75}
                  sizes="80px"
                  className="object-cover object-top"
                  onError={() => handleImageError(img.url)}
                />
              </button>
            );
          })}
        </div>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onKeyDown={handleDialogKeyDown}
        onClose={() => setIsZoomed(false)}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="m-auto w-[calc(100vw-1.5rem)] max-w-5xl h-[min(88vh,820px)] p-0 bg-slate-900 text-white border border-slate-700 rounded-lg shadow-2xl overscroll-contain backdrop:bg-slate-950/85 backdrop:overflow-hidden backdrop:overscroll-contain open:flex open:flex-col"
      >
        <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-slate-800 bg-slate-900 shrink-0">
          <div className="min-w-0">
            <h2 id={dialogTitleId} className="text-sm sm:text-base font-semibold text-white truncate">
              {title}
            </h2>
            <p className="text-xs text-slate-400">
              Photo {activeIndex + 1} of {totalImages} • {isZoomed ? '2x Detail View (click to reset)' : 'Click image to zoom'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsZoomed((prev) => !prev)}
              aria-pressed={isZoomed}
              aria-label={isZoomed ? 'Zoom out to fit screen' : 'Zoom in for brushwork detail'}
              className="min-h-[44px] px-3 flex items-center justify-center gap-1.5 bg-slate-800 text-white border border-slate-700 rounded-md hover:bg-slate-700 transition-colors focus-ring text-xs font-medium"
            >
              {isZoomed ? (
                <>
                  <ZoomOut className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Fit</span>
                </>
              ) : (
                <>
                  <ZoomIn className="w-4 h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">2x Zoom</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={closeLightbox}
              autoFocus
              className="min-h-[44px] min-w-[44px] flex items-center justify-center bg-white text-slate-900 rounded-md hover:bg-slate-100 transition-colors focus-ring shrink-0"
              aria-label="Close artwork inspection"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="relative flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6 bg-slate-950 overflow-hidden"
        >
          <div
            onClick={toggleZoom}
            onMouseMove={handleLightboxPointerMove}
            className={`relative w-full h-full z-0 overflow-hidden ${
              isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
            }`}
          >
            <Image
              key={`lightbox-${activeUrl}`}
              src={activeUrl}
              alt={activeImage.altText || title}
              fill
              unoptimized={activeUrl.toLowerCase().endsWith('.svg')}
              quality={90}
              sizes={
                isZoomed
                  ? '(max-width: 1024px) 180vw, 1920px'
                  : '(max-width: 1024px) calc(100vw - 3rem), 1200px'
              }
              style={{
                transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                transform: isZoomed ? 'scale(2)' : 'scale(1)',
              }}
              className="object-contain transition-transform duration-150 ease-out select-none"
              onError={() => handleImageError(activeImage.url)}
            />
          </div>

          {totalImages > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous artwork photo"
                className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/90 text-slate-900 rounded-md hover:bg-white transition-colors focus-ring"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next artwork photo"
                className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 min-h-[44px] min-w-[44px] flex items-center justify-center bg-white/90 text-slate-900 rounded-md hover:bg-white transition-colors focus-ring"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>
      </dialog>
    </div>
  );
}

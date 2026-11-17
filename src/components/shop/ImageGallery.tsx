'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ZoomIn, X, ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';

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
      : [{ url: '/placeholder-artwork.svg', altText: `${title} - Nathdwara Sacred Art` }];

  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomModalOpen, setIsZoomModalOpen] = useState(false);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [zoomScale, setZoomScale] = useState(1);

  const activeImage = imageList[activeIndex] || imageList[0];
  const activeUrl = failedUrls[activeImage.url] ? '/placeholder-artwork.svg' : activeImage.url;

  const handleImageError = (url: string) => {
    setFailedUrls((prev) => ({ ...prev, [url]: true }));
    setIsLoading(false);
  };

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev === 0 ? imageList.length - 1 : prev - 1));
    setIsLoading(true);
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveIndex((prev) => (prev + 1) % imageList.length);
    setIsLoading(true);
  };

  return (
    <div className="space-y-4 select-none">
      {/* Main Image Box: object-contain ensures artwork is never cropped */}
      <div
        onClick={() => setIsZoomModalOpen(true)}
        className="relative aspect-[4/5] bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs overflow-hidden group cursor-zoom-in"
      >
        {isLoading && (
          <div className="absolute inset-0 bg-[#EDE6DA] animate-pulse flex items-center justify-center z-0">
            <span className="text-xs text-[#8A8175] tracking-widest uppercase font-mono">
              Loading Sacred Painting...
            </span>
          </div>
        )}

        <Image
          src={activeUrl}
          alt={activeImage.altText || title}
          fill
          priority
          quality={95}
          sizes="(max-width: 768px) 100vw, 50vw"
          className={`object-contain p-2 sm:p-4 transition-all duration-300 group-hover:scale-[1.02] ${
            isLoading ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
          }`}
          onLoad={() => setIsLoading(false)}
          onError={() => handleImageError(activeImage.url)}
        />

        {/* Carousel arrows if multiple images */}
        {imageList.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 hover:bg-white text-[#1A1613] rounded-xs shadow-md border border-[#D9CDB8] transition-all opacity-0 group-hover:opacity-100 focus-ring z-10"
              aria-label="Previous artwork view"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 hover:bg-white text-[#1A1613] rounded-xs shadow-md border border-[#D9CDB8] transition-all opacity-0 group-hover:opacity-100 focus-ring z-10"
              aria-label="Next artwork view"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {/* Fullscreen Zoom CTA Pill */}
        <div className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 bg-[#1A1613]/90 text-[#FBF8F3] rounded-xs text-xs font-mono tracking-wider opacity-90 group-hover:opacity-100 transition-opacity shadow-md z-10">
          <ZoomIn className="w-3.5 h-3.5 text-[#B58A3C]" />
          <span>Click to Zoom 3x</span>
        </div>
      </div>

      {/* Thumbnail Strip */}
      {imageList.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {imageList.map((img, idx) => {
            const thumbUrl = failedUrls[img.url] ? '/placeholder-artwork.svg' : img.url;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setActiveIndex(idx);
                  setIsLoading(true);
                }}
                className={`relative w-20 h-24 shrink-0 bg-[#FBF8F3] rounded-xs overflow-hidden border-2 transition-all focus-ring ${
                  idx === activeIndex
                    ? 'border-[#B58A3C] shadow-xs'
                    : 'border-[#D9CDB8] hover:border-[#1A1613]'
                }`}
                aria-label={`View photo ${idx + 1}`}
              >
                <Image
                  src={thumbUrl}
                  alt={img.altText || `${title} thumbnail ${idx + 1}`}
                  fill
                  sizes="80px"
                  className="object-contain p-1"
                  onError={() => handleImageError(img.url)}
                />
              </button>
            );
          })}
        </div>
      )}

      {/* 3x High-Resolution Lightbox Modal */}
      {isZoomModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="High Resolution Artwork Zoom"
          className="fixed inset-0 z-50 bg-[#1A1613]/95 backdrop-blur-md flex flex-col items-center justify-between p-4 sm:p-6 animate-in fade-in duration-200"
        >
          {/* Top Bar */}
          <div className="w-full flex items-center justify-between text-white border-b border-[#3D352E] pb-3">
            <div className="space-y-0.5">
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#B58A3C]">
                Archival Lightbox View
              </span>
              <p className="font-serif text-base sm:text-lg font-semibold">{title}</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomScale((s) => (s >= 2.5 ? 1 : s + 0.75))}
                className="px-3 py-1.5 text-xs bg-[#2C241D] hover:bg-[#3D352E] border border-[#5C5044] rounded-xs text-[#FBF8F3] font-mono"
              >
                {zoomScale.toFixed(1)}x Zoom
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsZoomModalOpen(false);
                  setZoomScale(1);
                }}
                className="p-2 bg-[#2C241D] text-[#FBF8F3] rounded-xs hover:bg-[#3D352E] border border-[#5C5044] focus-ring"
                aria-label="Close zoom modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Centered Image with Smooth Zoom */}
          <div
            className="relative flex-1 w-full max-w-5xl my-4 overflow-hidden flex items-center justify-center cursor-zoom-out"
            onClick={() => setZoomScale((s) => (s >= 2.5 ? 1 : s + 0.75))}
          >
            <div
              className="relative w-full h-full transition-transform duration-300"
              style={{ transform: `scale(${zoomScale})` }}
            >
              <Image
                src={activeUrl}
                alt={activeImage.altText || title}
                fill
                quality={100}
                sizes="100vw"
                className="object-contain"
                onError={() => handleImageError(activeImage.url)}
              />
            </div>
          </div>

          {/* Bottom Caption & Controls */}
          <div className="w-full text-center text-xs text-[#D9CDB8]/80 font-sans border-t border-[#3D352E] pt-3">
            <span>Natural stone pigments & 24K gold foil details rendered in high resolution • Click image to toggle zoom</span>
          </div>
        </div>
      )}
    </div>
  );
}

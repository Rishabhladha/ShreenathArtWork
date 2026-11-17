'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface AnnouncementBarProps {
  messages?: string[];
  text?: string | null;
  link?: string | null;
  linkText?: string | null;
  active?: boolean;
}

const DEFAULT_MESSAGES = [
  'Complimentary Insured Shipping Across India on Artwork Orders Above ₹5,000',
  'Handcrafted by Master Pichwai Artists in Nathdwara • Natural Stone Pigments & 24K Gold Leaf',
  'Temple Certificate of Authenticity & Archival Framing Included With Every Painting',
];

export function AnnouncementBar({
  messages,
  text,
  link = '/catalog',
  linkText = 'Explore Gallery',
  active = true,
}: AnnouncementBarProps) {
  const [dismissed, setDismissed] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    try {
      const isDismissed = sessionStorage.getItem('saw_announcement_dismissed');
      if (isDismissed === 'true') {
        queueMicrotask(() => setDismissed(true));
      }
    } catch {
      // ignore in SSR or blocked storage
    }
  }, []);

  const activeMessages = text
    ? [text]
    : messages && messages.length > 0
    ? messages
    : DEFAULT_MESSAGES;

  // Auto-rotate messages every 5 seconds if multiple
  useEffect(() => {
    if (activeMessages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activeMessages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [activeMessages.length]);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('saw_announcement_dismissed', 'true');
    } catch {
      // ignore
    }
  };

  if (!active || dismissed) return null;

  return (
    <aside
      aria-label="Gallery Announcement"
      className="bg-[#1F2A4D] text-[#FBF8F3] text-xs h-9 sm:h-9 px-3 flex items-center justify-between border-b border-[#2C3B6B] select-none transition-all duration-300"
    >
      <div className="flex-1 flex items-center justify-center gap-2 overflow-hidden px-2 text-center">
        {activeMessages.length > 1 && (
          <button
            type="button"
            onClick={() =>
              setCurrentIndex((prev) => (prev === 0 ? activeMessages.length - 1 : prev - 1))
            }
            className="p-1 hover:text-[#B58A3C] transition-colors shrink-0"
            aria-label="Previous announcement"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="truncate tracking-wide font-sans text-[11px] sm:text-xs">
          <span>{activeMessages[currentIndex]}</span>
          {link && linkText && (
            <Link
              href={link}
              className="ml-2 font-medium underline text-[#B58A3C] hover:text-[#D9CDB8] transition-colors"
            >
              {linkText}
            </Link>
          )}
        </div>

        {activeMessages.length > 1 && (
          <button
            type="button"
            onClick={() => setCurrentIndex((prev) => (prev + 1) % activeMessages.length)}
            className="p-1 hover:text-[#B58A3C] transition-colors shrink-0"
            aria-label="Next announcement"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        className="p-1 hover:text-[#B58A3C] transition-colors shrink-0"
        aria-label="Dismiss announcement"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </aside>
  );
}

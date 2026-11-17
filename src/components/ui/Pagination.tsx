'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  className = '',
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const getPageNumbers = () => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('ellipsis');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-center gap-1.5 select-none ${className}`}
    >
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        aria-label="Previous page"
        className="w-9 h-9 flex items-center justify-center rounded-gallery border border-[#D9CDB8] bg-white text-[#1A1613] hover:bg-[#EDE6DA] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-ring"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {getPageNumbers().map((item, idx) => {
        if (item === 'ellipsis') {
          return (
            <span key={`ellipsis-${idx}`} className="w-8 text-center text-xs text-[#8A8175] select-none">
              …
            </span>
          );
        }

        const isCurrent = item === currentPage;
        return (
          <button
            key={item}
            type="button"
            aria-current={isCurrent ? 'page' : undefined}
            onClick={() => onPageChange(item)}
            className={`w-9 h-9 text-xs font-mono font-semibold rounded-gallery transition-colors focus-ring ${
              isCurrent
                ? 'bg-[#1A1613] text-[#FBF8F3] border border-[#1A1613]'
                : 'bg-white text-[#1A1613] border border-[#D9CDB8] hover:bg-[#EDE6DA]'
            }`}
          >
            {item}
          </button>
        );
      })}

      <button
        type="button"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        aria-label="Next page"
        className="w-9 h-9 flex items-center justify-center rounded-gallery border border-[#D9CDB8] bg-white text-[#1A1613] hover:bg-[#EDE6DA] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-ring"
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </nav>
  );
}

'use client';

import React from 'react';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export function Skeleton({ className = '', ...props }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse bg-[#EDE6DA] rounded-gallery ${className}`}
      {...props}
    />
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="bg-white border border-[#D9CDB8] rounded-gallery overflow-hidden flex flex-col space-y-3 p-3">
      {/* 4:5 Aspect Ratio image box */}
      <div className="aspect-[4/5] bg-[#EDE6DA] animate-pulse rounded-gallery w-full" />
      <div className="space-y-2 pt-1">
        <div className="h-3 bg-[#EDE6DA] animate-pulse rounded-gallery w-1/3" />
        <div className="h-4 bg-[#EDE6DA] animate-pulse rounded-gallery w-4/5" />
        <div className="h-4 bg-[#EDE6DA] animate-pulse rounded-gallery w-1/2 pt-1" />
      </div>
    </div>
  );
}

export function TableRowSkeleton({ columns = 5 }: { columns?: number }) {
  return (
    <tr className="border-b border-[#EDE6DA] animate-pulse">
      {Array.from({ length: columns }).map((_, idx) => (
        <td key={idx} className="px-4 py-3">
          <div className="h-3.5 bg-[#EDE6DA] rounded-gallery w-3/4" />
        </td>
      ))}
    </tr>
  );
}

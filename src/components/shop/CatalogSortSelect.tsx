'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

export function CatalogSortSelect({
  currentSort,
  buildSortUrl,
}: {
  currentSort: string;
  buildSortUrl: (sort: string) => string;
}) {
  const router = useRouter();

  return (
    <div className="flex items-center gap-1.5 bg-white border border-[#D9CDB8] rounded-xs px-2.5 py-1.5">
      <span className="text-[#8A8175]">Sort:</span>
      <select
        defaultValue={currentSort}
        onChange={(e) => {
          router.push(buildSortUrl(e.target.value));
        }}
        className="bg-transparent text-[#1A1613] font-medium border-none outline-none focus:ring-0 cursor-pointer text-xs"
      >
        <option value="newest">Newest Additions</option>
        <option value="price-asc">Price: Low to High</option>
        <option value="price-desc">Price: High to Low</option>
        <option value="title-asc">Title: A to Z</option>
      </select>
    </div>
  );
}

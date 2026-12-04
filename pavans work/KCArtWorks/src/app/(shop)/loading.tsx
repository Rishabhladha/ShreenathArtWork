import React from 'react';
import { Loader2 } from 'lucide-react';

export default function ShopLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col items-center justify-center min-h-[55vh] space-y-3">
      <Loader2 className="w-6 h-6 text-[#8C6205] animate-spin" aria-hidden="true" />
      <p className="text-sm font-medium text-[#4A3E2D]">Loading KC Art Works...</p>
    </div>
  );
}

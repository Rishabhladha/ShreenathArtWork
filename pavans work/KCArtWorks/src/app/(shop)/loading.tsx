import React from 'react';
import { Loader2 } from 'lucide-react';

export default function ShopLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 flex flex-col items-center justify-center min-h-[55vh] space-y-3">
      <Loader2 className="w-6 h-6 text-blue-600 animate-spin" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-700">Loading KC Art Works...</p>
    </div>
  );
}

'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { PATHS } from '@/lib/paths';

export default function ShopErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Shop page runtime error:', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16 text-center">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg p-8 space-y-5">
        <div className="w-11 h-11 mx-auto rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
          <AlertCircle className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-slate-900">
            Something went wrong
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            We could not load this gallery page right now. Try again or continue browsing our collection.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary text-sm py-2.5 px-5 min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Try Again</span>
          </button>
          <Link href={PATHS.catalog()} className="btn-secondary text-sm py-2.5 px-5 min-h-[44px]">
            Browse Catalog
          </Link>
        </div>
      </div>
    </div>
  );
}

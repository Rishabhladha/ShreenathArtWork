'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { PATHS } from '@/lib/paths';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Application runtime error:', error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 text-center bg-[#FFFDF8]">
      <div className="max-w-md w-full bg-[#FFFDF8] border border-[#DEC99C] rounded-lg p-8 space-y-5">
        <div className="w-11 h-11 mx-auto rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-[#231C10]">
            Something went wrong
          </h1>
          <p className="text-sm text-[#4A3E2D] leading-relaxed">
            An unexpected error occurred while loading this page. Try again or return home.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-primary text-sm py-2.5 px-5 min-h-[44px]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <Link href={PATHS.home} className="btn-secondary text-sm py-2.5 px-5 min-h-[44px]">
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}

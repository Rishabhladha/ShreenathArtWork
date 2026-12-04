import React from 'react';
import Link from 'next/link';
import { Compass, SearchX } from 'lucide-react';
import { PATHS } from '@/lib/paths';

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 text-center bg-[#FFFDF8]">
      <div className="max-w-md w-full bg-[#FFFDF8] border border-[#DEC99C] rounded-lg p-8 space-y-5">
        <div className="w-11 h-11 mx-auto rounded-lg bg-[#F8EED3] border border-[#DEC99C] flex items-center justify-center text-[#8C6205]">
          <SearchX className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold text-[#231C10]">
            Page not found
          </h1>
          <p className="text-sm text-[#4A3E2D] leading-relaxed">
            The painting or page you are looking for may have been moved or is unavailable.
          </p>
        </div>
        <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
          <Link href={PATHS.home} className="btn-primary text-sm py-2.5 px-5 min-h-[44px]">
            Return Home
          </Link>
          <Link href={PATHS.catalog()} className="btn-secondary text-sm py-2.5 px-5 min-h-[44px]">
            <Compass className="w-4 h-4 text-[#8C6205]" aria-hidden="true" />
            <span>Browse Paintings</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

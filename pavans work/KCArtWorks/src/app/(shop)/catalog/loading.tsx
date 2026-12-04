import React from 'react';

export default function CatalogLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="space-y-3 border-b border-[#DEC99C] pb-5">
        <div className="h-8 w-56 bg-[#E8DAC0] rounded-md animate-pulse" />
        <div className="h-4 w-72 bg-[#EFE6D2] rounded-md animate-pulse" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="hidden lg:block space-y-4">
          <div className="bg-[#FFFDF8] border border-[#DEC99C] rounded-lg p-5 space-y-4 animate-pulse">
            <div className="h-5 w-32 bg-[#E8DAC0] rounded-md" />
            <div className="space-y-2">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-9 w-full bg-[#EFE6D2] rounded-md" />
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 p-3.5 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg">
            <div className="h-9 w-36 bg-[#EFE6D2] rounded-md animate-pulse" />
            <div className="h-9 w-64 bg-[#EFE6D2] rounded-md animate-pulse" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div
                key={i}
                className="bg-[#FFFDF8] border border-[#DEC99C] rounded-lg overflow-hidden flex flex-col space-y-3 p-3.5 animate-pulse"
              >
                <div className="aspect-[4/5] bg-[#EFE6D2] rounded-md w-full" />
                <div className="h-3 w-20 bg-[#E8DAC0] rounded-md" />
                <div className="h-5 w-3/4 bg-[#E8DAC0] rounded-md" />
                <div className="h-4 w-24 bg-[#EFE6D2] rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

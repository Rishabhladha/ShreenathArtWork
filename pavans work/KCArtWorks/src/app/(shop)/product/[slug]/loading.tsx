import React from 'react';

export default function ProductLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 lg:pb-12 space-y-8">
      <div className="flex items-center gap-2">
        <div className="h-4 w-12 bg-[#E8DAC0] rounded-md animate-pulse" />
        <span className="text-xs text-[#7A694F]">/</span>
        <div className="h-4 w-24 bg-[#E8DAC0] rounded-md animate-pulse" />
        <span className="text-xs text-[#7A694F]">/</span>
        <div className="h-4 w-36 bg-[#EFE6D2] rounded-md animate-pulse" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        <div className="space-y-3">
          <div className="aspect-[4/5] bg-[#EFE6D2] border border-[#DEC99C] rounded-lg animate-pulse" />
          <div className="flex gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-20 h-20 bg-[#EFE6D2] border border-[#DEC99C] rounded-md animate-pulse"
              />
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="h-4 w-28 bg-[#F3E3B8] rounded-md animate-pulse" />
            <div className="h-8 w-4/5 bg-[#E8DAC0] rounded-md animate-pulse" />
          </div>

          <div className="p-4 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2">
            <div className="h-8 w-36 bg-[#E8DAC0] rounded-md animate-pulse" />
            <div className="h-3.5 w-48 bg-[#EFE6D2] rounded-md animate-pulse" />
          </div>

          <div className="space-y-3">
            <div className="h-4 w-24 bg-[#E8DAC0] rounded-md animate-pulse" />
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 w-24 bg-[#EFE6D2] rounded-md animate-pulse" />
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <div className="h-12 w-28 bg-[#EFE6D2] rounded-md animate-pulse" />
            <div className="h-12 flex-1 bg-[#F3E3B8] rounded-md animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

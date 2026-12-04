import React from 'react';

export default function AccountLoading() {
  return (
    <div
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading account section"
    >
      <div className="border-b border-[#DEC99C] pb-5 space-y-2">
        <div className="h-8 w-52 bg-[#E8DAC0] rounded-md" />
        <div className="h-4 w-40 bg-[#EFE6D2] rounded-md" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-5 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2">
            <div className="h-4 w-24 bg-[#E8DAC0] rounded" />
            <div className="h-6 w-16 bg-[#EFE6D2] rounded" />
          </div>
        ))}
      </div>

      <div className="bg-[#FFFDF8] border border-[#DEC99C] rounded-lg p-6 space-y-3">
        <div className="h-5 w-36 bg-[#E8DAC0] rounded" />
        <div className="h-10 w-full bg-[#EFE6D2] rounded" />
        <div className="h-10 w-full bg-[#EFE6D2] rounded" />
      </div>
    </div>
  );
}

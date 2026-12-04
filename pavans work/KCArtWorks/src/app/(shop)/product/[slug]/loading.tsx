import React from 'react';

export default function ProductLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-24 lg:pb-12 space-y-8">
      <div className="flex items-center gap-2">
        <div className="h-4 w-12 bg-slate-200 rounded-md animate-pulse" />
        <span className="text-xs text-slate-400">/</span>
        <div className="h-4 w-24 bg-slate-200 rounded-md animate-pulse" />
        <span className="text-xs text-slate-400">/</span>
        <div className="h-4 w-36 bg-slate-100 rounded-md animate-pulse" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
        <div className="space-y-3">
          <div className="aspect-[4/5] bg-slate-100 border border-slate-200 rounded-lg animate-pulse" />
          <div className="flex gap-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-20 h-20 bg-slate-100 border border-slate-200 rounded-md animate-pulse"
              />
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <div className="h-4 w-28 bg-blue-100 rounded-md animate-pulse" />
            <div className="h-8 w-4/5 bg-slate-200 rounded-md animate-pulse" />
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-lg space-y-2">
            <div className="h-8 w-36 bg-slate-200 rounded-md animate-pulse" />
            <div className="h-3.5 w-48 bg-slate-100 rounded-md animate-pulse" />
          </div>

          <div className="space-y-3">
            <div className="h-4 w-24 bg-slate-200 rounded-md animate-pulse" />
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-11 w-24 bg-slate-100 rounded-md animate-pulse" />
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <div className="h-12 w-28 bg-slate-100 rounded-md animate-pulse" />
            <div className="h-12 flex-1 bg-blue-100 rounded-md animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

import React from 'react';

export default function AccountLoading() {
  return (
    <div
      className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 animate-pulse"
      aria-busy="true"
      aria-label="Loading account section"
    >
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <div className="h-8 w-52 bg-slate-200 rounded-md" />
        <div className="h-4 w-40 bg-slate-100 rounded-md" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-5 bg-white border border-slate-200 rounded-lg space-y-2">
            <div className="h-4 w-24 bg-slate-200 rounded" />
            <div className="h-6 w-16 bg-slate-100 rounded" />
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
        <div className="h-5 w-36 bg-slate-200 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
        <div className="h-10 w-full bg-slate-100 rounded" />
      </div>
    </div>
  );
}

import React from 'react';

export default function AdminLoading() {
  return (
    <div
      className="space-y-6 max-w-7xl animate-pulse"
      aria-busy="true"
      aria-label="Loading admin section"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-neutral-800 pb-5">
        <div className="h-8 w-48 bg-slate-200 dark:bg-neutral-800 rounded-md" />
        <div className="h-9 w-32 bg-slate-100 dark:bg-neutral-800 rounded-md" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="p-5 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg space-y-3">
            <div className="h-3 w-24 bg-slate-200 dark:bg-neutral-800 rounded" />
            <div className="h-7 w-28 bg-slate-100 dark:bg-neutral-800 rounded" />
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-neutral-800/70 border-b border-slate-200 dark:border-neutral-800">
          <div className="h-4 w-40 bg-slate-200 dark:bg-neutral-700 rounded" />
        </div>
        <div className="divide-y divide-slate-200 dark:divide-neutral-800">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="px-4 py-4 flex items-center justify-between gap-4">
              <div className="h-4 w-1/4 bg-slate-100 dark:bg-neutral-800 rounded" />
              <div className="h-4 w-1/3 bg-slate-100 dark:bg-neutral-800 rounded" />
              <div className="h-4 w-20 bg-slate-100 dark:bg-neutral-800 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

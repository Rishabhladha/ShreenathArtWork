'use client';

import React, { useState } from 'react';
import { PATHS } from '@/lib/paths';

export function AdminCustomerToggle({
  customerId,
  initialActive,
}: {
  customerId: string;
  initialActive: boolean;
}) {
  const [isActive, setIsActive] = useState(initialActive);
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    setLoading(true);
    try {
      const res = await fetch(PATHS.api.admin.customer(customerId), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !isActive }),
      });
      if (res.ok) {
        setIsActive(!isActive);
      }
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={loading}
      aria-pressed={isActive}
      className={`min-h-[36px] px-3 py-1 text-[11px] rounded-md font-semibold border transition-colors focus-ring cursor-pointer disabled:opacity-50 ${
        isActive
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-red-950/60 dark:hover:text-red-300 dark:hover:border-red-800/60'
          : 'bg-red-50 text-red-700 border-red-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 dark:hover:border-emerald-800/60'
      }`}
    >
      {isActive ? 'Active' : 'Disabled'}
    </button>
  );
}

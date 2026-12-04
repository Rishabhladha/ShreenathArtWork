'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useAdminTheme } from './AdminThemeProvider';

interface AdminThemeToggleProps {
  className?: string;
}

export function AdminThemeToggle({ className = '' }: AdminThemeToggleProps) {
  const { theme, mounted, toggleTheme } = useAdminTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e)}
      title={mounted ? (isDark ? 'Switch to light mode' : 'Switch to dark mode') : 'Toggle color mode'}
      aria-pressed={mounted ? isDark : undefined}
      className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-[#DEC99C] dark:border-neutral-700 bg-[#F5EFE0] dark:bg-neutral-800 text-[#4A3E2D] dark:text-amber-300 hover:text-[#8C6205] dark:hover:text-amber-200 hover:bg-[#EFE6D2] dark:hover:bg-neutral-700 transition-colors focus-ring cursor-pointer ${className}`}
    >
      <span className="sr-only dark:hidden">Switch to dark mode</span>
      <span className="sr-only hidden dark:inline">Switch to light mode</span>
      <span className="relative w-4 h-4 inline-flex items-center justify-center" aria-hidden="true">
        <Moon className="w-4 h-4 absolute motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out opacity-100 rotate-0 scale-100 dark:opacity-0 dark:-rotate-90 dark:scale-50" />
        <Sun className="w-4 h-4 absolute motion-safe:transition-all motion-safe:duration-300 motion-safe:ease-out opacity-0 rotate-90 scale-50 dark:opacity-100 dark:rotate-0 dark:scale-100" />
      </span>
    </button>
  );
}

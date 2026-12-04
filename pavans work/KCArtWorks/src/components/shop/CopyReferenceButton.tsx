'use client';

import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface CopyReferenceButtonProps {
  value: string;
  label?: string;
  className?: string;
}

export function CopyReferenceButton({
  value,
  label = 'Copy',
  className = '',
}: CopyReferenceButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard permissions are blocked
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`min-h-[44px] px-3 py-2 inline-flex items-center gap-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-900 hover:border-blue-600 hover:bg-blue-50 transition-colors focus-ring ${className}`}
      aria-label={copied ? `Copied ${value}` : `Copy ${value}`}
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          <span className="text-emerald-700">Copied</span>
        </>
      ) : (
        <>
          <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>{label}</span>
        </>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? `${value} copied to clipboard` : ''}
      </span>
    </button>
  );
}

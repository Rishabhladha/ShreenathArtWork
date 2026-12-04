'use client';

import React from 'react';
import { Printer } from 'lucide-react';

export function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="btn-secondary text-xs py-2.5 px-4 min-h-[44px] inline-flex items-center gap-2"
    >
      <Printer className="w-4 h-4 text-[#8C6205]" aria-hidden="true" />
      <span>Print Invoice</span>
    </button>
  );
}

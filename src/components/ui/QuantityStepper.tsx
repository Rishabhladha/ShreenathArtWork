'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';

export interface QuantityStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

export function QuantityStepper({
  value,
  min = 1,
  max = 99,
  onChange,
  disabled = false,
  size = 'md',
}: QuantityStepperProps) {
  const handleDecrement = () => {
    if (value > min) {
      onChange(value - 1);
    }
  };

  const handleIncrement = () => {
    if (value < max) {
      onChange(value + 1);
    }
  };

  const btnClasses = size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';

  return (
    <div
      className="inline-flex items-center border border-[#D9CDB8] rounded-gallery bg-white overflow-hidden select-none"
      role="group"
      aria-label="Quantity selector"
    >
      <button
        type="button"
        onClick={handleDecrement}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
        className={`${btnClasses} flex items-center justify-center text-[#1A1613] hover:bg-[#EDE6DA] active:bg-[#D9CDB8] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-ring`}
      >
        <Minus className="w-3.5 h-3.5" />
      </button>

      <span
        className={`font-mono text-center font-semibold text-[#1A1613] ${
          size === 'sm' ? 'w-8 text-xs' : 'w-10 text-sm'
        }`}
        aria-live="polite"
      >
        {value}
      </span>

      <button
        type="button"
        onClick={handleIncrement}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
        className={`${btnClasses} flex items-center justify-center text-[#1A1613] hover:bg-[#EDE6DA] active:bg-[#D9CDB8] disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus-ring`}
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

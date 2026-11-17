'use client';

import React, { forwardRef, useId } from 'react';
import { Check } from 'lucide-react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: string;
  error?: string;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, error, id, className = '', disabled, checked, onChange, ...props }, ref) => {
    const generatedId = useId();
    const checkboxId = id || generatedId;

    return (
      <div className="flex items-start gap-3 select-none text-left">
        <div className="relative flex items-center justify-center pt-0.5">
          <input
            ref={ref}
            type="checkbox"
            id={checkboxId}
            checked={checked}
            disabled={disabled}
            onChange={onChange}
            className="peer sr-only"
            {...props}
          />
          <label
            htmlFor={checkboxId}
            className={`w-5 h-5 rounded-gallery border flex items-center justify-center cursor-pointer transition-colors focus-ring peer-focus-visible:outline-[#B58A3C] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${
              disabled
                ? 'bg-[#EDE6DA] border-[#D9CDB8] cursor-not-allowed opacity-60'
                : 'bg-white border-[#D9CDB8] hover:border-[#B58A3C] peer-checked:bg-[#1A1613] peer-checked:border-[#1A1613]'
            } ${error ? 'border-[#A63A2B]' : ''}`}
          >
            <Check
              className={`w-3.5 h-3.5 text-[#FBF8F3] transition-transform duration-150 ${
                checked ? 'scale-100' : 'scale-0'
              }`}
              strokeWidth={3}
            />
          </label>
        </div>
        <div className="text-sm">
          <label
            htmlFor={checkboxId}
            className={`font-medium cursor-pointer ${
              disabled ? 'text-[#8A8175] cursor-not-allowed' : 'text-[#1A1613]'
            }`}
          >
            {label}
          </label>
          {description && <p className="text-xs text-[#5C554C] mt-0.5">{description}</p>}
          {error && <p className="text-xs text-[#A63A2B] mt-0.5 font-medium">{error}</p>}
        </div>
      </div>
    );
  }
);

Checkbox.displayName = 'Checkbox';

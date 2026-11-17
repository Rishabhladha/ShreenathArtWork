'use client';

import React, { forwardRef, useId } from 'react';

export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: string;
}

export const Radio = forwardRef<HTMLInputElement, RadioProps>(
  ({ label, description, id, disabled, checked, onChange, className = '', ...props }, ref) => {
    const generatedId = useId();
    const radioId = id || generatedId;

    return (
      <div className="flex items-start gap-3 select-none text-left">
        <div className="relative flex items-center justify-center pt-0.5">
          <input
            ref={ref}
            type="radio"
            id={radioId}
            checked={checked}
            disabled={disabled}
            onChange={onChange}
            className="peer sr-only"
            {...props}
          />
          <label
            htmlFor={radioId}
            className={`w-5 h-5 rounded-full border flex items-center justify-center cursor-pointer transition-colors focus-ring peer-focus-visible:outline-[#B58A3C] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${
              disabled
                ? 'bg-[#EDE6DA] border-[#D9CDB8] cursor-not-allowed opacity-60'
                : 'bg-white border-[#D9CDB8] hover:border-[#B58A3C] peer-checked:border-[#1A1613]'
            }`}
          >
            <span
              className={`w-2.5 h-2.5 rounded-full bg-[#1A1613] transition-transform duration-150 ${
                checked ? 'scale-100' : 'scale-0'
              }`}
            />
          </label>
        </div>
        <div className="text-sm">
          <label
            htmlFor={radioId}
            className={`font-medium cursor-pointer ${
              disabled ? 'text-[#8A8175] cursor-not-allowed' : 'text-[#1A1613]'
            }`}
          >
            {label}
          </label>
          {description && <p className="text-xs text-[#5C554C] mt-0.5">{description}</p>}
        </div>
      </div>
    );
  }
);

Radio.displayName = 'Radio';

export interface SwitchProps {
  label?: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

export function Switch({ label, description, checked, onChange, disabled }: SwitchProps) {
  const switchId = useId();

  return (
    <div className="flex items-center justify-between gap-4 select-none">
      {label && (
        <div>
          <label
            htmlFor={switchId}
            className={`text-sm font-medium cursor-pointer ${
              disabled ? 'text-[#8A8175]' : 'text-[#1A1613]'
            }`}
          >
            {label}
          </label>
          {description && <p className="text-xs text-[#5C554C]">{description}</p>}
        </div>
      )}
      <button
        id={switchId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-ring disabled:cursor-not-allowed disabled:opacity-50 ${
          checked ? 'bg-[#1A1613]' : 'bg-[#D9CDB8]'
        }`}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

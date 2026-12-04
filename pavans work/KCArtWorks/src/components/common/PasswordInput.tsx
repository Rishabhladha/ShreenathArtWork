'use client';

import React, { useId, useState, forwardRef } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface PasswordInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
  label?: string;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className = '', error, label, id, 'aria-describedby': ariaDescribedBy, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const errorId = `${inputId}-error`;
    const describedBy = error
      ? [ariaDescribedBy, errorId].filter(Boolean).join(' ')
      : ariaDescribedBy;

    return (
      <div className="space-y-1.5 w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          <input
            {...props}
            id={inputId}
            ref={ref}
            type={showPassword ? 'text' : 'password'}
            aria-invalid={error ? 'true' : 'false'}
            aria-describedby={describedBy}
            className={`w-full min-h-[44px] pr-12 pl-3.5 py-2.5 text-sm bg-[#FFFDF8] dark:bg-neutral-800 border rounded-md focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 transition-colors ${
              error ? 'border-red-600' : 'border-[#DEC99C] dark:border-neutral-700 focus:border-[#9E7205] dark:focus:border-[#B8860B]'
            } ${className}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            className="absolute right-0.5 p-2 text-[#7A694F] dark:text-neutral-400 hover:text-[#231C10] dark:hover:text-neutral-100 focus-ring rounded-md transition-colors flex items-center justify-center min-h-[44px] min-w-[44px]"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            title={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4 text-[#8C6205] dark:text-[#E5C158]" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {error && (
          <p id={errorId} className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}
      </div>
    );
  }
);

PasswordInput.displayName = 'PasswordInput';

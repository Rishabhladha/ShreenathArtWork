'use client';

import React, { forwardRef, useId } from 'react';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      helperText,
      error,
      id,
      className = '',
      required,
      disabled,
      rows = 4,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const textareaId = id || generatedId;
    const errorId = `${textareaId}-error`;
    const helperId = `${textareaId}-helper`;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-xs font-semibold uppercase tracking-wider text-[#1A1613]"
          >
            {label}
            {required && <span className="text-[#A63A2B] ml-1">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : helperText ? helperId : undefined}
          className={`w-full bg-[#FFFFFF] text-[#1A1613] placeholder-[#8A8175] text-sm rounded-gallery border p-3 transition-colors focus-ring disabled:bg-[#EDE6DA]/50 disabled:cursor-not-allowed ${
            error
              ? 'border-[#A63A2B] focus-visible:outline-[#A63A2B]'
              : 'border-[#D9CDB8] hover:border-[#B58A3C] focus-visible:outline-[#B58A3C]'
          } ${className}`}
          {...props}
        />
        {error ? (
          <p id={errorId} className="text-xs text-[#A63A2B] font-medium" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p id={helperId} className="text-xs text-[#5C554C]">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';

'use client';

import React, { useRef } from 'react';

interface OtpDigitInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  length?: number;
  disabled?: boolean;
  hasError?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
  ariaLabelPrefix?: string;
}

export function OtpDigitInput({
  id = 'otp-digit-0',
  value,
  onChange,
  length = 6,
  disabled = false,
  hasError = false,
  describedBy,
  autoFocus = false,
  ariaLabelPrefix = 'Verification code digit',
}: OtpDigitInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const focusBox = (idx: number) => {
    const target = inputRefs.current[Math.max(0, Math.min(length - 1, idx))];
    if (target) {
      target.focus();
      target.select();
    }
  };

  const handleBoxChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[idx] = '';
      onChange(next.join(''));
      return;
    }

    // Handle pasted or autofilled multi-digit input
    if (cleaned.length > 1) {
      const nextValue = cleaned.slice(0, length);
      onChange(nextValue);
      focusBox(Math.min(nextValue.length, length) - 1);
      return;
    }

    const next = [...digits];
    next[idx] = cleaned;
    onChange(next.join('').slice(0, length));
    if (idx < length - 1) {
      focusBox(idx + 1);
    }
  };

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits];
        next[idx] = '';
        onChange(next.join(''));
        e.preventDefault();
      } else if (idx > 0) {
        const next = [...digits];
        next[idx - 1] = '';
        onChange(next.join(''));
        focusBox(idx - 1);
        e.preventDefault();
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusBox(idx - 1);
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault();
      focusBox(idx + 1);
    }
  };

  const handlePaste = (idx: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    e.preventDefault();

    if (pasted.length >= length) {
      const full = pasted.slice(0, length);
      onChange(full);
      focusBox(length - 1);
      return;
    }

    const next = [...digits];
    for (let offset = 0; offset < pasted.length && idx + offset < length; offset++) {
      next[idx + offset] = pasted[offset];
    }
    onChange(next.join('').slice(0, length));
    focusBox(Math.min(idx + pasted.length, length - 1));
  };

  return (
    <div
      className="grid grid-cols-6 gap-2 sm:gap-2.5"
      role="group"
      aria-label="6-digit verification code"
    >
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputRefs.current[idx] = el;
          }}
          id={idx === 0 ? id : `${id}-${idx}`}
          type="text"
          inputMode="numeric"
          pattern="\d*"
          autoComplete={idx === 0 ? 'one-time-code' : 'off'}
          maxLength={idx === 0 ? length : 1}
          disabled={disabled}
          autoFocus={autoFocus && idx === 0}
          value={digit}
          onChange={(e) => handleBoxChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={(e) => handlePaste(idx, e)}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={`${ariaLabelPrefix} ${idx + 1} of ${length}`}
          aria-invalid={hasError || undefined}
          aria-describedby={describedBy}
          className={`h-13 sm:h-14 w-full text-center font-mono text-xl sm:text-2xl font-bold tabular-nums rounded-lg border transition-all focus:outline-none focus:ring-2 disabled:opacity-50 ${
            hasError
              ? 'border-red-400 bg-red-50/40 text-red-900 focus:border-red-600 focus:ring-red-600/15'
              : digit
                ? 'border-blue-600/60 bg-white text-slate-900 focus:border-blue-600 focus:ring-blue-600/15'
                : 'border-slate-200 bg-slate-50/70 text-slate-900 focus:bg-white focus:border-blue-600 focus:ring-blue-600/15'
          }`}
        />
      ))}
    </div>
  );
}

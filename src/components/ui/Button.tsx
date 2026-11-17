'use client';

import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'accent' | 'destructive' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled = false,
      icon,
      className = '',
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseClasses =
      'inline-flex items-center justify-center font-medium rounded-gallery transition-all duration-150 focus-ring select-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 touch-min';

    const sizeClasses = {
      sm: 'text-xs px-3 py-1.5 min-h-[36px] gap-1.5',
      md: 'text-sm px-4 py-2 min-h-[44px] gap-2',
      lg: 'text-base px-6 py-3 min-h-[48px] gap-2.5',
    }[size];

    const variantClasses = {
      primary:
        'bg-[#1A1613] text-[#FBF8F3] border border-[#1A1613] hover:bg-[#2D2722] hover:border-[#B58A3C] active:scale-[0.985]',
      secondary:
        'bg-[#FBF8F3] text-[#1A1613] border border-[#D9CDB8] hover:bg-[#EDE6DA] hover:border-[#B58A3C] active:scale-[0.985]',
      accent:
        'bg-[#B58A3C] text-white border border-[#B58A3C] hover:bg-[#8C6A2A] hover:border-[#8C6A2A] active:scale-[0.985]',
      destructive:
        'bg-[#A63A2B] text-white border border-[#A63A2B] hover:bg-[#822D22] active:scale-[0.985]',
      ghost:
        'bg-transparent text-[#1A1613] border border-transparent hover:bg-[#EDE6DA] active:scale-[0.985]',
      outline:
        'bg-transparent text-[#1A1613] border border-[#D9CDB8] hover:border-[#1A1613] active:scale-[0.985]',
    }[variant];

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}
        {...props}
      >
        {loading ? (
          <Loader2 className="w-4 h-4 animate-spin text-current" />
        ) : (
          icon && <span className="shrink-0">{icon}</span>
        )}
        <span>{children}</span>
      </button>
    );
  }
);

Button.displayName = 'Button';

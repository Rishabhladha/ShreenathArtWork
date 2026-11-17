'use client';

import React from 'react';

export type BadgeVariant = 'ink' | 'gold' | 'vermilion' | 'sage' | 'amber' | 'stone' | 'outline';

export interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  size?: 'sm' | 'md';
  className?: string;
  icon?: React.ReactNode;
}

export function Badge({
  children,
  variant = 'stone',
  size = 'sm',
  className = '',
  icon,
}: BadgeProps) {
  const sizeClasses = {
    sm: 'text-[10px] px-2 py-0.5 tracking-wider gap-1',
    md: 'text-xs px-2.5 py-1 tracking-wide gap-1.5',
  }[size];

  const variantClasses = {
    ink: 'bg-[#1A1613] text-[#FBF8F3] border border-[#1A1613]',
    gold: 'bg-[#F9F4EB] text-[#8C6A2A] border border-[#D9CDB8] font-semibold',
    vermilion: 'bg-[#FDF2F0] text-[#A63A2B] border border-[#F5C2BC] font-semibold',
    sage: 'bg-[#F0F5F2] text-[#4F6B57] border border-[#BCD4C4] font-semibold',
    amber: 'bg-[#FDF7ED] text-[#B7791F] border border-[#F4DCB4] font-semibold',
    stone: 'bg-[#EDE6DA] text-[#1A1613] border border-[#D9CDB8]',
    outline: 'bg-transparent text-[#5C554C] border border-[#D9CDB8]',
  }[variant];

  return (
    <span
      className={`inline-flex items-center uppercase font-mono font-medium rounded-xs select-none ${sizeClasses} ${variantClasses} ${className}`}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}

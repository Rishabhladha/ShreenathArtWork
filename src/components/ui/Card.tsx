'use client';

import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'ivory' | 'white' | 'stone';
  bordered?: boolean;
}

export function Card({
  children,
  variant = 'white',
  bordered = true,
  className = '',
  ...props
}: CardProps) {
  const bgClasses = {
    white: 'bg-white',
    ivory: 'bg-[#FBF8F3]',
    stone: 'bg-[#EDE6DA]',
  }[variant];

  return (
    <div
      className={`rounded-card ${bgClasses} ${
        bordered ? 'border border-[#D9CDB8]' : ''
      } p-5 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

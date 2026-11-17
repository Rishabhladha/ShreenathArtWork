'use client';

import React from 'react';
import { Button } from './Button';
import { PackageOpen } from 'lucide-react';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
  className?: string;
}

export function EmptyState({
  icon = <PackageOpen className="w-10 h-10 text-[#B58A3C]" />,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`p-10 sm:p-14 bg-white border border-[#D9CDB8] rounded-card text-center flex flex-col items-center justify-center space-y-3 max-w-lg mx-auto ${className}`}
    >
      <div className="w-14 h-14 rounded-full bg-[#FBF8F3] border border-[#D9CDB8] flex items-center justify-center mb-1">
        {icon}
      </div>
      <h3 className="font-serif text-lg sm:text-xl font-bold text-[#1A1613]">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[#5C554C] max-w-sm leading-relaxed">
        {description}
      </p>

      {(actionLabel && (onAction || actionHref)) && (
        <div className="pt-2">
          {actionHref ? (
            <a href={actionHref} className="btn-primary text-xs py-2 px-4">
              {actionLabel}
            </a>
          ) : (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

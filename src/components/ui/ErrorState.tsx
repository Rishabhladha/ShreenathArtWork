'use client';

import React from 'react';
import { Button } from './Button';
import { AlertTriangle } from 'lucide-react';

export interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  supportLink?: string;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  supportLink = '/contact',
  className = '',
}: ErrorStateProps) {
  return (
    <div
      className={`p-8 sm:p-12 bg-[#FDF2F0] border border-[#F5C2BC] rounded-card text-center flex flex-col items-center justify-center space-y-3 max-w-lg mx-auto ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-white border border-[#F5C2BC] flex items-center justify-center text-[#A63A2B] mb-1">
        <AlertTriangle className="w-6 h-6" />
      </div>
      <h3 className="font-serif text-lg font-bold text-[#1A1613]">{title}</h3>
      <p className="text-xs text-[#5C554C] max-w-sm leading-relaxed">{message}</p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try Again
          </Button>
        )}
        {supportLink && (
          <a href={supportLink} className="text-xs text-[#8C6A2A] hover:underline font-medium">
            Contact Gallery Support
          </a>
        )}
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { Star } from 'lucide-react';

export interface RatingStarsProps {
  rating: number; // 1 to 5
  max?: number;
  interactive?: boolean;
  onRatingChange?: (rating: number) => void;
  size?: 'sm' | 'md' | 'lg';
  count?: number; // review count
  className?: string;
}

export function RatingStars({
  rating,
  max = 5,
  interactive = false,
  onRatingChange,
  size = 'md',
  count,
  className = '',
}: RatingStarsProps) {
  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5',
  }[size];

  return (
    <div className={`inline-flex items-center gap-1.5 select-none ${className}`}>
      <div className="flex items-center gap-0.5" role={interactive ? 'radiogroup' : undefined}>
        {Array.from({ length: max }, (_, idx) => {
          const starValue = idx + 1;
          const isFilled = starValue <= Math.round(rating);

          if (interactive) {
            return (
              <button
                key={starValue}
                type="button"
                onClick={() => onRatingChange && onRatingChange(starValue)}
                className="text-[#B58A3C] hover:scale-110 transition-transform p-0.5 focus-ring"
                aria-label={`Rate ${starValue} of ${max} stars`}
              >
                <Star
                  className={`${iconSizes} ${
                    isFilled ? 'fill-[#B58A3C] text-[#B58A3C]' : 'text-[#D9CDB8]'
                  }`}
                />
              </button>
            );
          }

          return (
            <Star
              key={starValue}
              className={`${iconSizes} ${
                isFilled ? 'fill-[#B58A3C] text-[#B58A3C]' : 'text-[#D9CDB8]'
              }`}
            />
          );
        })}
      </div>

      {count !== undefined && (
        <span className="text-xs text-[#5C554C] font-mono">
          ({count})
        </span>
      )}
    </div>
  );
}

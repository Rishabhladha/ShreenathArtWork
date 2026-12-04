import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { BreadcrumbItem } from '@/lib/paths';

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function Breadcrumbs({ items, className = '' }: BreadcrumbsProps) {
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol className="flex items-center text-xs text-[#7A694F] gap-1.5 flex-wrap">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const isCurrent = Boolean(item.isCurrent || isLast);
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5 min-w-0">
              {index > 0 && (
                <ChevronRight className="w-3.5 h-3.5 text-[#C7B38E] shrink-0" aria-hidden="true" />
              )}
              {item.href && !isCurrent ? (
                <Link
                  href={item.href}
                  className="hover:text-[#8C6205] transition-colors focus-ring rounded-sm py-1"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className="text-[#231C10] font-medium truncate max-w-[200px] sm:max-w-xs"
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

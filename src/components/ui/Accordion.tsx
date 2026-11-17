'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface AccordionItem {
  id: string;
  title: string;
  content: React.ReactNode;
  icon?: React.ReactNode;
}

export interface AccordionProps {
  items: AccordionItem[];
  allowMultiple?: boolean;
  defaultOpenIds?: string[];
  className?: string;
}

export function Accordion({
  items,
  allowMultiple = false,
  defaultOpenIds = [],
  className = '',
}: AccordionProps) {
  const [openIds, setOpenIds] = useState<string[]>(defaultOpenIds);

  const toggle = (id: string) => {
    if (allowMultiple) {
      setOpenIds((prev) =>
        prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
      );
    } else {
      setOpenIds((prev) => (prev.includes(id) ? [] : [id]));
    }
  };

  return (
    <div className={`divide-y divide-[#D9CDB8] border-y border-[#D9CDB8] ${className}`}>
      {items.map((item) => {
        const isOpen = openIds.includes(item.id);
        const headerId = `acc-header-${item.id}`;
        const panelId = `acc-panel-${item.id}`;

        return (
          <div key={item.id} className="py-2">
            <h3>
              <button
                type="button"
                id={headerId}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(item.id)}
                className="w-full flex items-center justify-between py-3 text-left focus-ring group"
              >
                <div className="flex items-center gap-2.5">
                  {item.icon && <span className="text-[#B58A3C]">{item.icon}</span>}
                  <span className="font-serif text-base sm:text-lg font-semibold text-[#1A1613] group-hover:text-[#B58A3C] transition-colors">
                    {item.title}
                  </span>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#8A8175] group-hover:text-[#1A1613] transition-transform duration-250 ease-out ${
                    isOpen ? 'rotate-180 text-[#B58A3C]' : ''
                  }`}
                />
              </button>
            </h3>

            {isOpen && (
              <div
                id={panelId}
                role="region"
                aria-labelledby={headerId}
                className="pb-4 pt-1 text-sm text-[#5C554C] leading-relaxed animate-fadeIn"
              >
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function Breadcrumb({ items, className = '' }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Breadcrumb" className={`text-xs text-[#8A8175] select-none ${className}`}>
      <ol className="flex items-center flex-wrap gap-1.5">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={idx} className="flex items-center gap-1.5">
              {item.href && !isLast ? (
                <a href={item.href} className="hover:text-[#1A1613] hover:underline transition-colors">
                  {item.label}
                </a>
              ) : (
                <span className={isLast ? 'text-[#1A1613] font-medium' : ''} aria-current={isLast ? 'page' : undefined}>
                  {item.label}
                </span>
              )}
              {!isLast && <span className="text-[#D9CDB8]">/</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

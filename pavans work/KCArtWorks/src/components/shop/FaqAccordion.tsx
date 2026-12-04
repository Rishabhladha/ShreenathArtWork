'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export interface FaqItem {
  question: string;
  answer: string;
}

interface FaqAccordionProps {
  items: FaqItem[];
}

export function FaqAccordion({ items }: FaqAccordionProps) {
  const [openIds, setOpenIds] = useState<Set<number>>(() => new Set(items.length > 0 ? [0] : []));

  const toggleItem = (idx: number) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  return (
    <div className="space-y-3">
        {items.map((faq, idx) => {
          const isOpen = openIds.has(idx);
          const buttonId = `faq-trigger-${idx}`;
          const panelId = `faq-panel-${idx}`;

          return (
            <div
              key={idx}
              className={`bg-[#FFFDF8] border rounded-lg transition-colors ${
                isOpen ? 'border-[#B8860B]' : 'border-[#DEC99C]'
              }`}
            >
              <h2 className="m-0">
                <button
                  type="button"
                  id={buttonId}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleItem(idx)}
                  className="w-full min-h-[52px] px-5 py-4 text-left flex items-center justify-between gap-4 text-sm sm:text-base font-semibold text-[#231C10] hover:bg-[#F5EFE0] transition-colors focus-ring rounded-lg cursor-pointer"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-[#8C6205] transition-transform duration-200 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </h2>

              <div
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                hidden={!isOpen}
                className="px-5 pb-5 pt-2 text-sm text-[#4A3E2D] leading-relaxed border-t border-[#E8DAC0]"
              >
                {faq.answer}
              </div>
            </div>
          );
        })}
    </div>
  );
}

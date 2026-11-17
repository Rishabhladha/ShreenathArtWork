'use client';

import React, { useState } from 'react';

export interface TabItem {
  id: string;
  label: React.ReactNode;
  content: React.ReactNode;
  badge?: string | number;
}

export interface TabsProps {
  tabs: TabItem[];
  defaultTab?: string;
  onChange?: (tabId: string) => void;
  className?: string;
}

export function Tabs({ tabs, defaultTab, onChange, className = '' }: TabsProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.id);

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId);
    if (onChange) onChange(tabId);
  };

  const activeContent = tabs.find((t) => t.id === activeTab)?.content;

  return (
    <div className={`w-full space-y-4 ${className}`}>
      <div className="flex border-b border-[#D9CDB8] overflow-x-auto no-scrollbar gap-1 sm:gap-2">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleTabClick(tab.id)}
              className={`flex items-center gap-2 py-3 px-4 text-xs sm:text-sm font-medium tracking-wide border-b-2 transition-colors whitespace-nowrap focus-ring ${
                isActive
                  ? 'border-[#B58A3C] text-[#1A1613] font-semibold'
                  : 'border-transparent text-[#5C554C] hover:text-[#1A1613] hover:border-[#D9CDB8]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-[#1A1613] text-[#FBF8F3]' : 'bg-[#EDE6DA] text-[#5C554C]'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" className="pt-2 animate-fadeIn">
        {activeContent}
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Role } from '@prisma/client';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';

interface AdminSidebarProps {
  role?: Role;
}

export function AdminSidebar({ role }: AdminSidebarProps) {
  const pathname = usePathname();

  const visibleSections = ADMIN_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => item.href !== PATHS.admin.settings || role === Role.OWNER
    ),
  })).filter((section) => section.items.length > 0);

  return (
    <aside
      aria-label="Gallery management navigation"
      className="w-60 bg-[#F5EFE0] dark:bg-neutral-900 border-r border-[#DEC99C] dark:border-neutral-800 flex-col shrink-0 overflow-y-auto hidden md:flex select-none print:hidden"
    >
      <nav className="p-3.5 pb-16 space-y-4">
        {visibleSections.map((section) => (
          <div key={section.title} className="space-y-1">
            <h3 className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#7A694F] dark:text-neutral-500">
              {section.title}
            </h3>
            <div className="space-y-0.5 pt-0.5">
              {section.items.map((item) => {
                const isActive = isPathActive(pathname, item.href, item.exact);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={`min-h-[40px] flex items-center justify-between px-3 py-2 text-xs rounded-md transition-colors focus-ring ${
                      isActive
                        ? 'bg-[#9E7205] text-white font-semibold'
                        : 'text-[#4A3E2D] dark:text-neutral-300 hover:text-[#231C10] dark:hover:text-white hover:bg-[#FFFDF8] dark:hover:bg-neutral-800 font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-white' : 'text-[#7A694F] dark:text-neutral-500'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}

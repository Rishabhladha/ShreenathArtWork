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

  // If on admin login page, hide sidebar
  if (pathname === PATHS.admin.login()) {
    return null;
  }

  return (
    <aside className="w-[240px] bg-[#1A1613] text-[#FBF8F3] border-r border-[#2D2722] flex flex-col shrink-0 overflow-y-auto hidden md:flex select-none">
      <div className="p-4 border-b border-[#2D2722]">
        <Link href={PATHS.admin.dashboard} className="block group">
          <span className="font-serif text-base font-bold tracking-wider text-[#FBF8F3] group-hover:text-[#B58A3C] transition-colors block">
            SHREENATH ART WORK
          </span>
          <span className="text-[10px] tracking-widest text-[#B58A3C] uppercase font-mono block mt-0.5">
            Gallery Curator Backoffice
          </span>
        </Link>
      </div>

      <div className="p-3 space-y-5 flex-1">
        {ADMIN_NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <h3 className="px-3 text-[10px] font-mono font-bold uppercase tracking-widest text-[#8A8175]">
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
                    className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-gallery transition-all duration-150 ${
                      isActive
                        ? 'bg-[#2D2722] text-[#FBF8F3] border-l-2 border-[#B58A3C] font-semibold'
                        : 'text-[#D9CDB8] hover:text-[#FBF8F3] hover:bg-[#2D2722]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-[#B58A3C]' : 'text-[#8A8175]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-[#2D2722] text-[#B58A3C] font-semibold">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="p-3 border-t border-[#2D2722] bg-[#15120F]">
        <div className="flex items-center justify-between text-[11px] text-[#8A8175]">
          <div>
            <p className="font-medium text-[#D9CDB8]">Temple Sanctum Art</p>
            <p className="text-[10px] text-[#8A8175]">Nathdwara, Rajasthan</p>
          </div>
          {role && (
            <span className="px-2 py-0.5 rounded-gallery text-[10px] font-mono font-bold bg-[#B58A3C] text-[#1A1613]">
              {role}
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Role } from '@prisma/client';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';
import { useAdminTheme } from './AdminThemeProvider';

interface AdminSidebarProps {
  role?: Role;
}

export function AdminSidebar({ role }: AdminSidebarProps) {
  const pathname = usePathname();
  const { theme } = useAdminTheme();
  const isDark = theme === 'dark';

  // If on admin login page, hide sidebar
  if (pathname === PATHS.admin.login()) {
    return null;
  }

  return (
    <aside
      className={`w-[248px] border-r flex flex-col shrink-0 overflow-y-auto hidden md:flex select-none transition-colors duration-300 ${
        isDark
          ? 'bg-[#060911] text-[#F8FAFC] border-[#1A2438]'
          : 'bg-[#0B132B] text-[#F8FAFC] border-[#172347]'
      }`}
    >
      <div className={`p-4 border-b ${isDark ? 'border-[#1A2438]' : 'border-[#172347]'}`}>
        <Link href={PATHS.admin.dashboard} className="block group">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-xs bg-[#D4AF37] flex items-center justify-center text-[#0B132B] font-serif font-black text-xs shadow-xs">
              S
            </div>
            <div>
              <span className="font-serif text-sm font-bold tracking-wider text-white group-hover:text-[#D4AF37] transition-colors block leading-tight">
                SHREENATH ART
              </span>
              <span className="text-[9px] tracking-widest text-[#D4AF37] uppercase font-mono block font-semibold">
                Nathdwara Atelier
              </span>
            </div>
          </div>
        </Link>
      </div>

      <div className="p-3 space-y-5 flex-1">
        {ADMIN_NAV_SECTIONS.map((section) => (
          <div key={section.title} className="space-y-1">
            <h3 className="px-3 text-[10px] font-mono font-bold uppercase tracking-wider text-[#94A3B8]">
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
                    className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-md transition-all duration-150 ${
                      isActive
                        ? isDark
                          ? 'bg-[#0E1626] text-white border-l-2 border-[#E5C158] font-semibold shadow-xs'
                          : 'bg-[#162244] text-white border-l-2 border-[#D4AF37] font-semibold shadow-xs'
                        : isDark
                        ? 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]/70'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#162244]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive
                            ? isDark ? 'text-[#E5C158]' : 'text-[#D4AF37]'
                            : 'text-[#64748B]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded-full font-semibold border ${
                          isDark
                            ? 'bg-[#0E1626] text-[#E5C158] border-[#1E2E4E]'
                            : 'bg-[#162244] text-[#E5C158] border-[#233566]'
                        }`}
                      >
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

      <div
        className={`p-3.5 border-t transition-colors duration-300 ${
          isDark
            ? 'border-[#1A2438] bg-[#03060B]'
            : 'border-[#172347] bg-[#060B1A]'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
          <div>
            <p className="font-semibold text-white">Temple Sanctum</p>
            <p className="text-[10px] text-[#64748B]">Nathdwara, Rajasthan</p>
          </div>
          {role && (
            <span className="px-2 py-0.5 rounded-xs text-[10px] font-mono font-bold bg-[#D4AF37] text-[#0B132B] shadow-xs">
              {role}
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

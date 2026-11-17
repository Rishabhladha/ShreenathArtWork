'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Role } from '@prisma/client';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';
import { TrendingUp, LogOut } from 'lucide-react';
import { signOut } from 'next-auth/react';

interface AdminSidebarProps {
  role?: Role;
  userName?: string | null;
  userEmail?: string | null;
}

export function AdminSidebar({ role, userName, userEmail }: AdminSidebarProps) {
  const pathname = usePathname();

  if (pathname === PATHS.admin.login()) {
    return null;
  }

  const initials = userName
    ? userName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : (userEmail?.[0] || 'A').toUpperCase();

  return (
    <aside
      className="flex flex-col h-full nav-scroll overflow-y-auto select-none shrink-0"
      style={{
        width: '232px',
        minWidth: '232px',
        background: '#FFFFFF',
        borderRight: '1px solid var(--edge)',
      }}
    >
      {/* Brand Logo header */}
      <Link
        href={PATHS.admin.dashboard}
        className="flex items-center gap-3 px-5 py-4 transition-opacity hover:opacity-90 cursor-pointer"
        style={{ borderBottom: '1px solid var(--edge)' }}
      >
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-sm text-white shrink-0 shadow-xs"
          style={{ background: 'var(--primary-accent)' }}
        >
          <TrendingUp size={16} strokeWidth={2.5} />
        </div>
        <div>
          <div
            className="font-display font-bold text-sm tracking-wider"
            style={{ color: 'var(--ink-dark)', letterSpacing: '0.04em' }}
          >
            SHREENATH
          </div>
          <div className="text-[10px] font-mono" style={{ color: 'var(--ink-soft)' }}>
            Commerce & Gallery Ops
          </div>
        </div>
      </Link>

      {/* Nav items organized by section */}
      <div className="flex-1 py-3 overflow-y-auto">
        {ADMIN_NAV_SECTIONS.map((section) => (
          <div key={section.title} className="mb-3.5">
            <div className="px-5 pt-1.5 pb-1">
              <span
                className="text-[10px] font-bold tracking-wider uppercase font-mono"
                style={{ color: 'var(--ink-muted)' }}
              >
                {section.title}
              </span>
            </div>

            <nav className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = isPathActive(pathname, item.href, item.exact);
                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                  >
                    <Icon
                      size={15}
                      strokeWidth={isActive ? 2.5 : 2}
                      className="nav-icon"
                    />
                    <span className="truncate flex-1">{item.label}</span>
                    {item.badge && (
                      <span
                        className="font-mono text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
                        style={{
                          background: isActive ? '#DBEAFE' : 'var(--surface-2)',
                          color: isActive ? '#1D4ED8' : 'var(--ink-soft)',
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}
      </div>

      {/* User profile & Sign out footer */}
      <div style={{ borderTop: '1px solid var(--edge)' }} className="p-3 bg-white">
        <div className="w-full flex items-center gap-3 p-2 rounded-xl text-left bg-slate-50 border border-slate-100">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-xs text-white shrink-0 shadow-xs"
            style={{ background: 'linear-gradient(135deg, #1E293B, #0F172A)' }}
          >
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate" style={{ color: 'var(--ink-dark)' }}>
              {userName || 'Curator Admin'}
            </div>
            <div className="text-[10px] font-mono truncate" style={{ color: 'var(--ink-soft)' }}>
              {role || 'OWNER'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => signOut({ callbackUrl: PATHS.admin.login() })}
          className="w-full flex items-center gap-2.5 px-3 py-2 mt-1.5 rounded-lg text-xs transition-colors cursor-pointer"
          style={{ color: 'var(--ink-soft)' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = '#DC2626';
            e.currentTarget.style.background = '#FEF2F2';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = 'var(--ink-soft)';
            e.currentTarget.style.background = 'transparent';
          }}
        >
          <LogOut size={13} />
          <span>Sign out</span>
        </button>
      </div>
    </aside>
  );
}

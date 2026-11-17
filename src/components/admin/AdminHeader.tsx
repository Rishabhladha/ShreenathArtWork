'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { LogOut, ExternalLink, Menu, X, Shield, Search, Bell, Moon, Sun } from 'lucide-react';
import { Role } from '@prisma/client';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';
import { useAdminTheme } from './AdminThemeProvider';

interface AdminHeaderProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: Role;
  };
}

export function AdminHeader({ user }: AdminHeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useAdminTheme();
  const isDark = theme === 'dark';
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [prevPathname, setPrevPathname] = useState(pathname);

  // Close mobile drawer when route changes
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileDrawerOpen(false);
  }

  // Prevent background scrolling when mobile drawer is open
  useEffect(() => {
    if (mobileDrawerOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileDrawerOpen]);

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalSearch.trim()) return;
    const q = encodeURIComponent(globalSearch.trim());
    if (globalSearch.toUpperCase().startsWith('ORD-') || globalSearch.includes('@') || /^\d{10}$/.test(globalSearch)) {
      router.push(`${PATHS.admin.orders}?search=${q}`);
    } else {
      router.push(`${PATHS.admin.products}?search=${q}`);
    }
  };

  const isLoginPage = pathname === PATHS.admin.login();

  return (
    <>
      <header
        className={`h-[60px] px-4 sm:px-6 flex items-center justify-between shrink-0 sticky top-0 z-30 select-none shadow-xs transition-colors duration-300 border-b ${
          isDark
            ? 'bg-[#111827] text-[#F8FAFC] border-[#293548]'
            : 'bg-white text-[#0F172A] border-[#CBD5E1]'
        }`}
      >
        <div className="flex items-center gap-3">
          {/* Mobile Menu Hamburger */}
          {!isLoginPage && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              className={`p-2 -ml-2 md:hidden rounded-md border transition-colors ${
                isDark
                  ? 'text-[#94A3B8] hover:text-white border-[#374151] hover:bg-[#1E293B]'
                  : 'text-[#64748B] hover:text-[#0F172A] border-[#CBD5E1] hover:bg-[#F4F6F9]'
              }`}
              aria-label={mobileDrawerOpen ? 'Close management menu' : 'Open management menu'}
            >
              {mobileDrawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          )}

          <Link href={PATHS.admin.dashboard} className="flex items-center gap-2">
            <span
              className={`font-serif text-base sm:text-lg font-bold tracking-wider transition-colors ${
                isDark ? 'text-white' : 'text-[#0F172A]'
              }`}
            >
              SHREENATH ART WORK
            </span>
            <span className="text-[10px] uppercase font-mono tracking-wider px-2 py-0.5 bg-[#0B132B] text-[#D4AF37] font-bold rounded-xs border border-[#1E293B]">
              Atelier
            </span>
          </Link>
        </div>

        {/* Global Admin Search Bar (Desktop) */}
        {!isLoginPage && (
          <form
            onSubmit={handleGlobalSearch}
            className="hidden lg:flex items-center flex-1 max-w-md mx-8 relative"
          >
            <div className={`absolute left-3 pointer-events-none ${isDark ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
              <Search className="w-3.5 h-3.5" />
            </div>
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search orders, artworks, collectors, SKUs..."
              className={`w-full text-xs rounded-md border py-2 pl-9 pr-3 transition-all focus:outline-none focus:ring-1 ${
                isDark
                  ? 'bg-[#1E293B] text-[#F8FAFC] placeholder-[#64748B] border-[#374151] focus:border-[#E5C158] focus:bg-[#111827] focus:ring-[#E5C158]'
                  : 'bg-[#F4F6F9] text-[#0F172A] placeholder-[#94A3B8] border-[#CBD5E1] focus:border-[#D4AF37] focus:bg-white focus:ring-[#D4AF37]'
              }`}
            />
          </form>
        )}

        <div className="flex items-center gap-2 sm:gap-3 text-xs">
          {/* Live Storefront Link */}
          <Link
            href={PATHS.home}
            target="_blank"
            rel="noopener noreferrer"
            className={`flex items-center gap-1.5 py-1.5 px-3 rounded-md border font-medium transition-colors ${
              isDark
                ? 'text-[#CBD5E1] hover:text-white border-[#374151] hover:bg-[#1E293B]'
                : 'text-[#475569] hover:text-[#0F172A] border-[#CBD5E1] hover:bg-[#F4F6F9]'
            }`}
            title="Open Live Gallery in new tab"
          >
            <span className="hidden sm:inline">Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
          </Link>

          {/* Night Mode / Day Mode Toggle with Animated Transition */}
          <button
            type="button"
            onClick={toggleTheme}
            className={`p-2 rounded-md border transition-all duration-200 flex items-center justify-center relative overflow-hidden group ${
              isDark
                ? 'bg-[#1E293B] text-[#F3BA2F] border-[#374151] hover:bg-[#334155] hover:border-[#4B5563]'
                : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F4F6F9] hover:text-[#0F172A]'
            }`}
            title={isDark ? 'Switch to Light Mode' : 'Switch to Night Mode'}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Night Mode'}
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-[#F3BA2F] day-icon-enter group-hover:rotate-45 transition-transform" />
            ) : (
              <Moon className="w-4 h-4 text-[#334155] night-icon-enter group-hover:-rotate-12 transition-transform" />
            )}
          </button>

          {/* Notifications Bell */}
          {!isLoginPage && (
            <Link
              href={PATHS.admin.orders}
              className={`p-2 rounded-md border transition-colors relative ${
                isDark
                  ? 'text-[#CBD5E1] hover:text-white border-[#374151] hover:bg-[#1E293B]'
                  : 'text-[#475569] hover:text-[#0F172A] border-[#CBD5E1] hover:bg-[#F4F6F9]'
              }`}
              title="Notifications & Fulfillment Queue"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#D4AF37] ring-2 ring-white" />
            </Link>
          )}

          {user && (
            <div className={`flex items-center gap-3 pl-2 sm:pl-3 border-l ${isDark ? 'border-[#293548]' : 'border-[#CBD5E1]'}`}>
              <div className="text-right hidden sm:block">
                <span className={`block font-semibold truncate max-w-[140px] ${isDark ? 'text-white' : 'text-[#0F172A]'}`}>
                  {user.name || user.email}
                </span>
                <span className="text-[10px] text-[#D4AF37] uppercase tracking-wider font-mono font-bold">
                  {user.role}
                </span>
              </div>

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: PATHS.admin.login() })}
                className={`p-2 rounded-md border transition-colors ${
                  isDark
                    ? 'text-[#94A3B8] hover:text-rose-400 hover:bg-rose-950/40 border-[#374151]'
                    : 'text-[#64748B] hover:text-[#DC2626] hover:bg-rose-50 border-[#CBD5E1]'
                }`}
                title="Sign Out of Management"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {!isLoginPage && mobileDrawerOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />

          <div className="relative w-4/5 max-w-xs bg-[#0B132B] text-[#F8FAFC] h-full flex flex-col z-50 shadow-2xl overflow-y-auto">
            <div className="p-4 bg-[#060B1A] border-b border-[#172347] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-xs bg-[#D4AF37] flex items-center justify-center text-[#0B132B] font-serif font-black text-xs">
                  S
                </div>
                <span className="font-serif font-bold text-sm tracking-wide text-white">Shreenath Atelier</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 text-[#94A3B8] hover:text-white rounded-md"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user && (
              <div className="px-4 py-3 bg-[#111C3D] border-b border-[#172347] flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold text-white truncate">{user.name || user.email}</p>
                  <p className="text-[10px] text-[#94A3B8] truncate">{user.email}</p>
                </div>
                <span className="px-2 py-0.5 rounded-xs text-[10px] font-mono font-bold bg-[#D4AF37] text-[#0B132B] shrink-0">
                  {user.role}
                </span>
              </div>
            )}

            <div className="p-3 space-y-4 flex-1">
              {ADMIN_NAV_SECTIONS.map((section) => (
                <div key={section.title} className="space-y-1">
                  <h4 className="px-3 text-[10px] font-mono font-bold uppercase tracking-wider text-[#94A3B8]">
                    {section.title}
                  </h4>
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
                              ? 'bg-[#162244] text-white border-l-2 border-[#D4AF37] font-semibold'
                              : 'text-[#94A3B8] hover:text-white hover:bg-[#162244]/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Icon
                              className={`w-4 h-4 shrink-0 transition-colors ${
                                isActive ? 'text-[#D4AF37]' : 'text-[#64748B]'
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                          {item.badge && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#162244] text-[#E5C158] font-semibold border border-[#233566]">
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
          </div>
        </div>
      )}
    </>
  );
}

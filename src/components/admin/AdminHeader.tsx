'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { LogOut, ExternalLink, Menu, X, Shield, Search, Bell } from 'lucide-react';
import { Role } from '@prisma/client';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';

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
      <header className="h-16 bg-[#1A1613] text-[#FBF8F3] px-4 sm:px-6 flex items-center justify-between border-b border-[#2D2722] shrink-0 sticky top-0 z-30 select-none">
        <div className="flex items-center gap-3">
          {/* Mobile Menu Hamburger */}
          {!isLoginPage && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              className="p-2 -ml-2 text-[#D9CDB8] hover:text-white md:hidden rounded-gallery focus-ring"
              aria-label={mobileDrawerOpen ? 'Close management menu' : 'Open management menu'}
            >
              {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}

          <Link href={PATHS.admin.dashboard} className="flex items-center gap-2">
            <span className="font-serif text-base sm:text-lg font-bold tracking-wider text-[#FBF8F3]">
              SHREENATH ART WORK
            </span>
            <span className="text-[10px] uppercase font-mono tracking-widest px-1.5 py-0.5 bg-[#B58A3C] text-[#1A1613] font-bold rounded-gallery">
              Admin
            </span>
          </Link>
        </div>

        {/* Global Admin Search Bar (Desktop) */}
        {!isLoginPage && (
          <form
            onSubmit={handleGlobalSearch}
            className="hidden lg:flex items-center flex-1 max-w-md mx-8 relative"
          >
            <div className="absolute left-3 text-[#8A8175] pointer-events-none">
              <Search className="w-3.5 h-3.5" />
            </div>
            <input
              type="text"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search orders by #/phone/email, artworks by title/SKU..."
              className="w-full bg-[#2D2722] text-[#FBF8F3] placeholder-[#8A8175] text-xs rounded-gallery border border-[#3D352E] py-2 pl-9 pr-3 focus:outline-none focus:border-[#B58A3C] transition-colors"
            />
          </form>
        )}

        <div className="flex items-center gap-2 sm:gap-4 text-xs">
          {/* Live Storefront Link */}
          <Link
            href={PATHS.home}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#D9CDB8] hover:text-white flex items-center gap-1.5 py-1 px-2.5 rounded-gallery hover:bg-white/5 transition-colors"
            title="Open Live Gallery in new tab"
          >
            <span className="hidden sm:inline">Storefront</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#B58A3C]" />
          </Link>

          {/* Notifications Bell */}
          {!isLoginPage && (
            <Link
              href={PATHS.admin.orders}
              className="p-2 text-[#D9CDB8] hover:text-[#FBF8F3] hover:bg-white/5 rounded-gallery transition-colors relative"
              title="Notifications & Fulfillment Queue"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#B58A3C]" />
            </Link>
          )}

          {user && (
            <div className="flex items-center gap-3 pl-2 sm:pl-3 border-l border-[#2D2722]">
              <div className="text-right hidden sm:block">
                <span className="block font-medium truncate max-w-[140px] text-[#FBF8F3]">
                  {user.name || user.email}
                </span>
                <span className="text-[10px] text-[#B58A3C] uppercase tracking-wider font-mono font-semibold">
                  {user.role}
                </span>
              </div>

              <button
                type="button"
                onClick={() => signOut({ callbackUrl: PATHS.admin.login() })}
                className="p-2 text-[#D9CDB8] hover:text-white hover:bg-white/10 rounded-gallery transition-colors focus-ring"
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
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />

          <div className="relative w-4/5 max-w-xs bg-[#1A1613] text-[#FBF8F3] h-full flex flex-col z-50 shadow-drawer overflow-y-auto">
            <div className="p-4 bg-[#15120F] border-b border-[#2D2722] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#B58A3C]" />
                <span className="font-serif font-bold text-sm tracking-wide">Gallery Management</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                className="p-1.5 text-[#D9CDB8] hover:text-white rounded-gallery focus-ring"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user && (
              <div className="px-4 py-3 bg-[#231E1A] border-b border-[#2D2722] flex items-center justify-between">
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold text-[#FBF8F3] truncate">{user.name || user.email}</p>
                  <p className="text-[10px] text-[#8A8175] truncate">{user.email}</p>
                </div>
                <span className="px-2 py-0.5 rounded-gallery text-[10px] font-mono font-bold bg-[#B58A3C] text-[#1A1613] shrink-0">
                  {user.role}
                </span>
              </div>
            )}

            <div className="p-3 space-y-4 flex-1">
              {ADMIN_NAV_SECTIONS.map((section) => (
                <div key={section.title} className="space-y-1">
                  <h4 className="px-3 text-[10px] font-mono font-bold uppercase tracking-widest text-[#8A8175]">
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
          </div>
        </div>
      )}
    </>
  );
}

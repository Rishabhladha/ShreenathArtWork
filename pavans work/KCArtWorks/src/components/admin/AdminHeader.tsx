'use client';

import React, { useState, useEffect, useRef, useId } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut } from '@/lib/auth-client';
import { LogOut, ExternalLink, Menu, X, Shield } from 'lucide-react';
import { Role } from '@prisma/client';
import { PATHS, isPathActive } from '@/lib/paths';
import { ADMIN_NAV_SECTIONS } from './adminNavConfig';
import { AdminThemeToggle } from './AdminThemeToggle';

interface AdminHeaderProps {
  user?: {
    name?: string | null;
    email?: string | null;
    role?: Role;
  };
}

export function AdminHeader({ user }: AdminHeaderProps) {
  const pathname = usePathname();
  const [openForPath, setOpenForPath] = useState<string | null>(null);
  const mobileDrawerOpen = openForPath === pathname;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const pressedOutsideRef = useRef(false);
  const drawerId = useId();

  // Sync native <dialog> modal state without mutating document.body.style.overflow
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (mobileDrawerOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [mobileDrawerOpen]);

  // Close drawer if viewport expands past md breakpoint
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpenForPath(null);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const visibleSections = ADMIN_NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(
      (item) => item.href !== PATHS.admin.settings || user?.role === Role.OWNER
    ),
  })).filter((section) => section.items.length > 0);

  return (
    <>
      <header className="h-16 bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 px-4 sm:px-6 flex items-center justify-between border-b border-[#DEC99C] dark:border-neutral-800 shrink-0 sticky top-0 z-30 print:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setOpenForPath(mobileDrawerOpen ? null : pathname)}
            aria-expanded={mobileDrawerOpen}
            aria-controls={drawerId}
            className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center text-[#4A3E2D] dark:text-neutral-300 hover:text-[#8C6205] dark:hover:text-[#E5C158] hover:bg-[#F5EFE0] dark:hover:bg-neutral-800 md:hidden rounded-md transition-colors focus-ring"
            aria-label={mobileDrawerOpen ? 'Close management menu' : 'Open management menu'}
          >
            {mobileDrawerOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link href={PATHS.admin.dashboard} className="flex items-center gap-2 focus-ring rounded-md">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#9E7205] text-white text-xs font-bold">
              KC
            </span>
            <span className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              KC Art Works
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 text-xs">
          <AdminThemeToggle />

          <Link
            href={PATHS.home}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#4A3E2D] dark:text-neutral-300 hover:text-[#8C6205] dark:hover:text-[#E5C158] flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-md hover:bg-[#F5EFE0] dark:hover:bg-neutral-800 transition-colors focus-ring font-medium"
            title="Open Storefront in new tab"
          >
            <span className="hidden sm:inline">View Store</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          {user && (
            <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-3 border-l border-[#DEC99C] dark:border-neutral-800">
              <div className="text-right hidden sm:block">
                <span className="block font-medium truncate max-w-[150px] text-[#231C10] dark:text-neutral-100">
                  {user.name || user.email}
                </span>
                <span className="text-[10px] text-[#8C6205] dark:text-[#E5C158] uppercase tracking-wider font-mono font-semibold">
                  {user.role}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  signOut({
                    fetchOptions: {
                      onSuccess: () => {
                        window.location.href = PATHS.admin.login();
                      },
                    },
                  })
                }
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[#7A694F] dark:text-neutral-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors focus-ring cursor-pointer"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <dialog
        ref={dialogRef}
        id={drawerId}
        aria-label="Gallery management navigation"
        onClose={() => setOpenForPath(null)}
        onCancel={(e) => {
          e.preventDefault();
          setOpenForPath(null);
        }}
        onPointerDown={(e) => {
          pressedOutsideRef.current = Boolean(
            sheetRef.current && !sheetRef.current.contains(e.target as Node)
          );
        }}
        onPointerUp={(e) => {
          if (
            pressedOutsideRef.current &&
            sheetRef.current &&
            !sheetRef.current.contains(e.target as Node)
          ) {
            setOpenForPath(null);
          }
          pressedOutsideRef.current = false;
        }}
        className="md:hidden fixed inset-0 m-0 p-0 w-full h-full max-w-none max-h-none bg-transparent border-0 overscroll-contain backdrop:bg-[#231C10]/50 dark:backdrop:bg-neutral-950/75 backdrop:overflow-hidden backdrop:overscroll-contain open:flex print:hidden"
      >
          <div
            ref={sheetRef}
            className="w-4/5 max-w-xs bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 h-[100svh] flex flex-col shadow-xl overflow-y-auto overscroll-contain border-r border-[#DEC99C] dark:border-neutral-800"
          >
            <div className="px-4 py-3 bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 flex items-center justify-between border-b border-[#DEC99C] dark:border-neutral-800 shrink-0">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#8C6205] dark:text-[#E5C158]" />
                <span className="font-semibold text-sm">Menu</span>
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setOpenForPath(null)}
                className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center text-[#7A694F] dark:text-neutral-400 hover:text-[#231C10] dark:hover:text-white hover:bg-[#F5EFE0] dark:hover:bg-neutral-800 rounded-md transition-colors focus-ring"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {user && (
              <div className="px-4 py-3 bg-[#F5EFE0] dark:bg-neutral-800/60 border-b border-[#DEC99C] dark:border-neutral-800 flex items-center justify-between shrink-0">
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold text-[#231C10] dark:text-neutral-100 truncate">{user.name || user.email}</p>
                  <p className="text-[11px] text-[#7A694F] dark:text-neutral-400 truncate">{user.email}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold bg-[#F8EED3] dark:bg-[#C59B27]/15 text-[#8C6205] dark:text-[#F0D57A] border border-[#DEC99C] dark:border-[#C59B27]/30 shrink-0">
                  {user.role}
                </span>
              </div>
            )}

            <nav className="p-4 pb-16 space-y-5 flex-1">
              {visibleSections.map((section) => (
                <div key={section.title} className="space-y-1">
                  <h3 className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#7A694F] dark:text-neutral-500">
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
                          onClick={() => setOpenForPath(null)}
                          className={`flex items-center justify-between px-3 py-2 text-xs rounded-md transition-colors min-h-[44px] focus-ring ${
                            isActive
                              ? 'bg-[#F8EED3] dark:bg-[#C59B27]/15 text-[#8C6205] dark:text-[#F0D57A] font-semibold'
                              : 'text-[#4A3E2D] dark:text-neutral-300 hover:text-[#231C10] dark:hover:text-white hover:bg-[#F5EFE0] dark:hover:bg-neutral-800 font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                isActive ? 'text-[#8C6205] dark:text-[#E5C158]' : 'text-[#7A694F] dark:text-neutral-500'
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

            <div className="p-4 border-t border-[#DEC99C] dark:border-neutral-800 bg-[#FFFDF8] dark:bg-neutral-900 space-y-2 shrink-0">
              <Link
                href={PATHS.home}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpenForPath(null)}
                className="w-full btn-secondary text-xs py-2 px-3 flex items-center justify-center gap-1.5"
              >
                <span>View Store</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() =>
                  signOut({
                    fetchOptions: {
                      onSuccess: () => {
                        window.location.href = PATHS.admin.login();
                      },
                    },
                  })
                }
                className="w-full min-h-[44px] py-2 px-3 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md font-medium flex items-center justify-center gap-1.5 transition-colors focus-ring"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </dialog>
    </>
  );
}

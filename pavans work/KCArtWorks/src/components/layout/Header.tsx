'use client';

import React, { Suspense, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';
import { useSession, signOut } from '@/lib/auth-client';
import { useMounted } from '@/hooks/use-mounted';
import {
  ShoppingBag,
  Heart,
  User,
  Menu,
  X,
  Search,
  ArrowRight,
  LayoutDashboard,
  Package,
  LogOut,
} from 'lucide-react';
import { PATHS, isNavLinkActive, isPathActive } from '@/lib/paths';

export interface HeaderSiteSettings {
  businessName?: string | null;
}

const PRIMARY_NAV_LINKS = [
  { href: PATHS.catalog(), label: 'Shop' },
  { href: PATHS.category('pichwai'), label: 'Pichwai' },
  { href: PATHS.category('shreenathji-portraits'), label: 'Portraits' },
  { href: PATHS.customOrder, label: 'Custom Order' },
  { href: PATHS.info.about, label: 'About' },
] as const;

const MOBILE_NAV_LINKS = [
  { href: PATHS.catalog(), label: 'All Paintings' },
  { href: PATHS.category('pichwai'), label: 'Pichwai' },
  { href: PATHS.category('shreenathji-portraits'), label: 'Sanctum Portraits' },
  { href: PATHS.category('festival-and-utsav'), label: 'Festival & Utsav' },
  { href: PATHS.category('miniature-art'), label: 'Miniature Art' },
  { href: PATHS.customOrder, label: 'Custom Order' },
  { href: PATHS.info.about, label: 'About' },
  { href: PATHS.info.contact, label: 'Contact' },
] as const;

function DesktopNavLinks({ pathname }: { pathname: string }) {
  const searchParams = useSearchParams();

  return (
    <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 shrink-0">
      {PRIMARY_NAV_LINKS.map((link) => {
        const isActive = isNavLinkActive(pathname, searchParams, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isActive ? 'page' : undefined}
            className={`whitespace-nowrap px-3 py-2 rounded-md text-sm transition-colors focus-ring ${
              isActive
                ? 'bg-[#F8EED3] text-[#8C6205] font-semibold border border-[#DEC99C]'
                : 'text-[#4A3E2D] hover:text-[#231C10] hover:bg-[#F5EFE0] font-medium'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function DesktopNavLinksFallback({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1 shrink-0">
      {PRIMARY_NAV_LINKS.map((link) => {
        const isActive = !link.href.includes('?') && isPathActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`whitespace-nowrap px-3 py-2 rounded-md text-sm transition-colors focus-ring ${
              isActive
                ? 'bg-[#F8EED3] text-[#8C6205] font-semibold border border-[#DEC99C]'
                : 'text-[#4A3E2D] hover:text-[#231C10] hover:bg-[#F5EFE0] font-medium'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNavLinks({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  const searchParams = useSearchParams();

  return (
    <>
      {MOBILE_NAV_LINKS.map((link) => {
        const isActive = isNavLinkActive(pathname, searchParams, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-[44px] py-2.5 px-3 text-sm flex items-center justify-between transition-colors focus-ring rounded-md ${
              isActive
                ? 'text-[#8C6205] font-semibold bg-[#F8EED3] border border-[#DEC99C]'
                : 'text-[#231C10] hover:bg-[#F5EFE0] font-medium'
            }`}
          >
            <span>{link.label}</span>
            <ArrowRight className="w-4 h-4 text-[#7A694F]" aria-hidden="true" />
          </Link>
        );
      })}
    </>
  );
}

function SearchParamSync({ onSync }: { onSync: (q: string) => void }) {
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  useEffect(() => {
    queueMicrotask(() => {
      onSync(urlSearch);
    });
  }, [urlSearch, onSync]);

  return null;
}

export function Header({ siteSettings }: { siteSettings?: HeaderSiteSettings | null } = {}) {
  const mounted = useMounted();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const mobileDialogRef = useRef<HTMLDialogElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);
  const pressedOutsideRef = useRef(false);
  const mobileMenuId = useId();

  const pathname = usePathname() || '/';
  const router = useRouter();
  const { data: session } = useSession();

  const cartItemCount = useCartStore((state) => state.getItemCount());
  const setCartDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const wishlistCount = useWishlistStore((state) => state.items.length);

  const businessName = siteSettings?.businessName?.trim() || 'KC Art Works';

  useEffect(() => {
    if (searchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    const dialog = mobileDialogRef.current;
    if (!dialog) return;

    if (mobileMenuOpen && !dialog.open) {
      dialog.showModal();
    } else if (!mobileMenuOpen && dialog.open) {
      dialog.close();
    }
  }, [mobileMenuOpen]);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) setMobileMenuOpen(false);
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);

  const handleMobileSignOut = () => {
    if (signingOut) return;
    setSigningOut(true);
    signOut({
      fetchOptions: {
        onSuccess: () => {
          setMobileMenuOpen(false);
          window.location.href = PATHS.home;
        },
        onError: () => {
          setSigningOut(false);
        },
      },
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      router.push(PATHS.catalog({ search: trimmed }));
      setSearchOpen(false);
      setMobileMenuOpen(false);
    } else {
      router.push(PATHS.catalog());
      setSearchOpen(false);
    }
  };

  return (
    <>
      <Suspense fallback={null}>
        <SearchParamSync onSync={setSearchQuery} />
      </Suspense>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-[#231C10] focus:text-[#FAF7EE] focus:px-4 focus:py-2 focus:text-sm focus:rounded-md"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 bg-[#FAF7EE]/95 backdrop-blur-md border-b border-[#DEC99C] shadow-[0_2px_12px_rgba(35,28,16,0.04)] print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 h-16">
            {/* Mobile Menu Button & Brand */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls={mobileMenuId}
                className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-[#231C10] hover:text-[#8C6205] hover:bg-[#F5EFE0] focus-ring rounded-md"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>

              <Link
                href={PATHS.home}
                className="flex items-center gap-2.5 py-1 focus-ring rounded-md"
              >
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#231C10] border border-[#C59B27] text-[#F8D98C] text-xs font-bold tracking-tight">
                  KC
                </span>
                <span className="font-serif text-lg sm:text-xl font-semibold text-[#231C10] tracking-wide">
                  {businessName}
                </span>
              </Link>
            </div>

            {/* Desktop Primary Links */}
            <Suspense fallback={<DesktopNavLinksFallback pathname={pathname} />}>
              <DesktopNavLinks pathname={pathname} />
            </Suspense>

            {/* Always-Visible Desktop Inline Search for Zero-Friction Discovery */}
            <form
              onSubmit={handleSearchSubmit}
              className="hidden md:flex items-center flex-1 max-w-xs xl:max-w-sm relative"
              role="search"
            >
              <Search
                className="w-4 h-4 text-[#7A694F] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search paintings"
                placeholder="Search paintings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-8 text-sm bg-[#FFFDF8] border border-[#DEC99C] rounded-md text-[#231C10] placeholder:text-[#7A694F] focus:bg-white focus:border-[#B8860B] focus-ring transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 p-1 text-[#7A694F] hover:text-[#231C10] rounded-sm"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Utility Actions */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-[#231C10] hover:text-[#8C6205] hover:bg-[#F5EFE0] transition-colors focus-ring rounded-md"
                aria-label="Toggle search"
                aria-expanded={searchOpen}
              >
                <Search className="w-5 h-5" />
              </button>

              <Link
                href={PATHS.account.wishlist}
                className="hidden lg:flex relative min-h-[44px] min-w-[44px] items-center justify-center text-[#231C10] hover:text-[#8C6205] hover:bg-[#F5EFE0] transition-colors focus-ring rounded-md"
                aria-label={mounted ? `Wishlist with ${wishlistCount} items` : 'Wishlist'}
              >
                <Heart className="w-5 h-5" />
                {mounted && wishlistCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-4 h-4 px-1 text-[10px] bg-[#9E7205] text-white flex items-center justify-center rounded-full font-semibold leading-none">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {session?.user && (session.user.role === 'OWNER' || session.user.role === 'STAFF') ? (
                <Link
                  href={PATHS.admin.dashboard}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#231C10] text-[#FAF7EE] hover:bg-[#382D1C] px-3 py-2 rounded-md border border-[#C59B27]/60 transition-colors focus-ring min-h-[40px]"
                  title="Open Admin Dashboard"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#C59B27]" />
                  <span>Admin</span>
                </Link>
              ) : (
                <Link
                  href={session?.user ? PATHS.account.profile : PATHS.account.login()}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#231C10] hover:text-[#8C6205] hover:bg-[#F5EFE0] transition-colors focus-ring rounded-md"
                  aria-label={session?.user ? 'Customer account' : 'Sign in'}
                >
                  <User className="w-5 h-5" />
                </Link>
              )}

              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="hidden lg:flex relative min-h-[44px] px-2.5 sm:px-3 items-center justify-center gap-1.5 text-[#231C10] hover:text-[#8C6205] hover:bg-[#F8EED3] bg-[#FFFDF8] border border-[#DEC99C] rounded-md transition-colors focus-ring"
                aria-label={mounted ? `Open shopping cart with ${cartItemCount} items` : 'Open shopping cart'}
              >
                <ShoppingBag className="w-4 h-4 text-[#9E7205]" />
                <span className="hidden sm:inline text-xs font-medium">Cart</span>
                {mounted && cartItemCount > 0 && (
                  <span className="min-w-5 h-5 px-1 text-[11px] bg-[#9E7205] text-white flex items-center justify-center rounded-full font-semibold leading-none">
                    {cartItemCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile Search Bar */}
          {searchOpen && (
            <div className="md:hidden py-3 border-t border-[#DEC99C]">
              <form onSubmit={handleSearchSubmit} className="flex gap-2" role="search">
                <input
                  ref={mobileSearchInputRef}
                  type="search"
                  placeholder="Search paintings, themes, sizes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 min-h-[44px] px-3.5 py-2 text-sm bg-[#FFFDF8] border border-[#DEC99C] rounded-md focus:bg-white focus:border-[#B8860B] focus-ring text-[#231C10] placeholder:text-[#7A694F]"
                />
                <button type="submit" className="btn-primary text-xs px-4 min-h-[44px]">
                  Search
                </button>
              </form>
            </div>
          )}
        </div>
      </header>

      {/* Mobile Menu Slide-Over Drawer */}
      <dialog
        ref={mobileDialogRef}
        id={mobileMenuId}
        aria-label="Mobile navigation menu"
        onClose={() => setMobileMenuOpen(false)}
        onCancel={(e) => {
          e.preventDefault();
          setMobileMenuOpen(false);
        }}
        onPointerDown={(e) => {
          pressedOutsideRef.current = Boolean(
            mobileSheetRef.current && !mobileSheetRef.current.contains(e.target as Node)
          );
        }}
        onPointerUp={(e) => {
          if (
            pressedOutsideRef.current &&
            mobileSheetRef.current &&
            !mobileSheetRef.current.contains(e.target as Node)
          ) {
            setMobileMenuOpen(false);
          }
          pressedOutsideRef.current = false;
        }}
        className="gallery-drawer gallery-drawer--left lg:hidden print:hidden"
      >
        <div
          ref={mobileSheetRef}
          className="gallery-drawer-sheet w-[min(20rem,86vw)] bg-[#FAF7EE] border-r border-[#DEC99C] shadow-2xl flex flex-col"
        >
          <div className="h-16 px-4 border-b border-[#DEC99C] flex items-center justify-between shrink-0 bg-[#FFFDF8]">
            <Link
              href={PATHS.home}
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 py-1 focus-ring rounded-md"
            >
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[#231C10] border border-[#C59B27] text-[#F8D98C] text-xs font-bold tracking-tight">
                KC
              </span>
              <span className="font-serif text-base font-semibold text-[#231C10] tracking-wide">
                {businessName}
              </span>
            </Link>
            <button
              type="button"
              autoFocus
              onClick={() => setMobileMenuOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7A694F] hover:text-[#231C10] focus-ring rounded-md"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-8">
            <nav aria-label="Mobile collections and account" className="flex flex-col space-y-1">
              <Suspense fallback={null}>
                <MobileNavLinks pathname={pathname} onNavigate={() => setMobileMenuOpen(false)} />
              </Suspense>
              <div className="border-t border-[#DEC99C] my-2 pt-2 space-y-1">
                {session?.user ? (
                  <>
                    <Link
                      href={PATHS.account.profile}
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[44px] text-sm font-medium text-[#231C10] hover:bg-[#F5EFE0] py-2.5 px-3 rounded-md flex items-center justify-between focus-ring"
                    >
                      <span className="truncate">Account ({session.user.name || session.user.email})</span>
                      <User className="w-4 h-4 text-[#7A694F] shrink-0" />
                    </Link>
                    <Link
                      href={PATHS.account.orders}
                      onClick={() => setMobileMenuOpen(false)}
                      className="min-h-[44px] text-sm font-medium text-[#231C10] hover:bg-[#F5EFE0] py-2.5 px-3 rounded-md flex items-center justify-between focus-ring"
                    >
                      <span>My Orders</span>
                      <Package className="w-4 h-4 text-[#7A694F] shrink-0" />
                    </Link>
                    {(session.user.role === 'OWNER' || session.user.role === 'STAFF') && (
                      <Link
                        href={PATHS.admin.dashboard}
                        onClick={() => setMobileMenuOpen(false)}
                        className="min-h-[44px] text-sm font-semibold text-[#8C6205] hover:bg-[#F8EED3] py-2.5 px-3 rounded-md flex items-center justify-between focus-ring"
                      >
                        <span>Admin Dashboard</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleMobileSignOut}
                      disabled={signingOut}
                      className="min-h-[44px] text-sm font-medium text-red-700 hover:bg-red-50 py-2.5 px-3 rounded-md flex items-center justify-between text-left w-full disabled:opacity-50 focus-ring"
                    >
                      <span>{signingOut ? 'Signing Out...' : 'Sign Out'}</span>
                      <LogOut className="w-4 h-4 shrink-0" />
                    </button>
                  </>
                ) : (
                  <Link
                    href={PATHS.account.login()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="min-h-[44px] text-sm font-semibold text-[#8C6205] hover:bg-[#F8EED3] py-2.5 px-3 rounded-md flex items-center justify-between focus-ring"
                  >
                    <span>Sign In / Register</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                )}
              </div>
            </nav>
          </div>
        </div>
      </dialog>
    </>
  );
}

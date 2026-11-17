'use client';

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';
import { useSession } from 'next-auth/react';
import { ShoppingBag, Heart, User, Menu, X, Search, MapPin, Sparkles } from 'lucide-react';
import { PATHS, isPathActive } from '@/lib/paths';
import { SearchModal } from './SearchModal';

const emptySubscribe = () => () => {};
function useMounted() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

export function Header() {
  const mounted = useMounted();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  const pathname = usePathname();
  const isHomePage = pathname === '/';
  const { data: session } = useSession();

  const cartItemCount = useCartStore((state) => state.getItemCount());
  const setCartDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const wishlistCount = useWishlistStore((state) => state.items.length);

  // Scroll detection for 24px threshold
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { href: PATHS.catalog(), label: 'Gallery Catalog' },
    { href: PATHS.category('pichwai'), label: 'Pichwai' },
    { href: PATHS.category('shreenathji-portraits'), label: 'Sanctum Portraits' },
    { href: PATHS.category('miniature-art'), label: 'Miniature Art' },
    { href: PATHS.customOrder, label: 'Custom Commission' },
    { href: PATHS.info.about, label: 'Our Story' },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-[#1A1613] focus:text-[#FBF8F3] focus:px-4 focus:py-2 focus:text-sm shadow-md"
      >
        Skip to main content
      </a>

      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          isHomePage && !isScrolled
            ? 'bg-transparent border-b border-transparent'
            : 'bg-[#FBF8F3]/95 backdrop-blur-md border-b border-[#D9CDB8] shadow-[0_2px_12px_rgba(26,22,19,0.04)]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Mobile menu trigger */}
            <div className="flex items-center lg:hidden">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#1A1613] hover:text-[#B58A3C] focus-ring rounded-xs"
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>

            {/* Gallery Branding */}
            <div className="flex flex-col items-center lg:items-start">
              <Link href={PATHS.home} className="group text-center lg:text-left py-1">
                <span className="block font-serif text-lg sm:text-2xl tracking-[0.16em] text-[#1A1613] font-semibold group-hover:text-[#B58A3C] transition-colors">
                  SHREENATH ART WORK
                </span>
                <span className="block text-[9px] sm:text-[10px] tracking-[0.24em] text-[#B58A3C] uppercase font-sans font-medium mt-0.5">
                  Nathdwara Haveli Gallery
                </span>
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-7 text-sm">
              {navLinks.map((link) => {
                const isActive = isPathActive(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`transition-colors py-1.5 border-b-2 text-xs uppercase tracking-wider font-medium ${
                      isActive
                        ? 'border-[#B58A3C] text-[#B58A3C] font-semibold'
                        : 'border-transparent text-[#5C554C] hover:text-[#1A1613]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Action Icons with Accessible 44px Touch Targets */}
            <div className="flex items-center space-x-1 sm:space-x-2">
              {/* Search Modal Trigger */}
              <button
                type="button"
                onClick={() => setSearchModalOpen(true)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#1A1613] hover:text-[#B58A3C] transition-colors focus-ring rounded-xs"
                aria-label="Search paintings (Ctrl+K)"
                title="Search Artworks (Ctrl+K)"
              >
                <Search className="w-5 h-5" />
              </button>

              {/* Order Tracking Quick Link */}
              <Link
                href={PATHS.trackOrder()}
                className="hidden md:flex items-center text-xs text-[#5C554C] hover:text-[#1A1613] px-3 py-1.5 rounded-xs border border-[#D9CDB8] hover:border-[#1A1613] transition-colors min-h-[36px]"
                title="Track your order delivery"
              >
                <MapPin className="w-3.5 h-3.5 mr-1.5 text-[#B58A3C]" />
                <span className="font-medium">Track Order</span>
              </Link>

              {/* Wishlist */}
              <Link
                href={PATHS.account.wishlist}
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center text-[#1A1613] hover:text-[#B58A3C] transition-colors focus-ring rounded-xs"
                aria-label={mounted ? `Wishlist with ${wishlistCount} items` : 'Wishlist'}
              >
                <Heart className="w-5 h-5" />
                {mounted && wishlistCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-4 h-4 px-1 text-[10px] bg-[#B58A3C] text-white flex items-center justify-center rounded-full font-bold">
                    {wishlistCount}
                  </span>
                )}
              </Link>

              {/* Staff / Owner Backoffice Button */}
              {session?.user && (session.user.role === 'OWNER' || session.user.role === 'STAFF') && (
                <Link
                  href={PATHS.admin.dashboard}
                  className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold bg-[#1A1613] text-[#FBF8F3] hover:bg-[#8C6A2A] px-3 py-1.5 rounded-xs border border-[#1A1613] transition-colors min-h-[36px]"
                  title="Gallery Backoffice Admin"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#B58A3C]" />
                  <span>Admin</span>
                </Link>
              )}

              {/* Account Profile Link */}
              <Link
                href={
                  session?.user
                    ? session.user.role === 'OWNER' || session.user.role === 'STAFF'
                      ? PATHS.admin.dashboard
                      : PATHS.account.profile
                    : PATHS.account.login()
                }
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#1A1613] hover:text-[#B58A3C] transition-colors focus-ring rounded-xs"
                aria-label={session?.user ? 'Collector account' : 'Sign in to gallery'}
              >
                <User className="w-5 h-5" />
              </Link>

              {/* Shopping Cart Drawer Trigger */}
              <button
                type="button"
                onClick={() => setCartDrawerOpen(true)}
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center text-[#1A1613] hover:text-[#B58A3C] transition-colors focus-ring rounded-xs"
                aria-label={mounted ? `Open shopping cart with ${cartItemCount} items` : 'Open shopping cart'}
              >
                <ShoppingBag className="w-5 h-5" />
                {mounted && cartItemCount > 0 && (
                  <span className="absolute top-2 right-2 min-w-4 h-4 px-1 text-[10px] bg-[#1A1613] text-[#FBF8F3] flex items-center justify-center rounded-full font-bold">
                    {cartItemCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#D9CDB8] bg-[#FBF8F3] px-5 pt-4 pb-8 space-y-4 shadow-xl">
            <nav className="flex flex-col divide-y divide-[#EDE6DA]">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-base font-serif text-[#1A1613] hover:text-[#B58A3C] py-3 flex items-center justify-between"
                >
                  <span>{link.label}</span>
                  <span className="text-xs text-[#8A8175]">→</span>
                </Link>
              ))}
              <Link
                href={PATHS.trackOrder()}
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-medium text-[#5C554C] hover:text-[#1A1613] py-3 flex items-center justify-between"
              >
                <span>Track Order Shipment</span>
                <MapPin className="w-4 h-4 text-[#B58A3C]" />
              </Link>
              {session?.user ? (
                <>
                  <Link
                    href={PATHS.account.profile}
                    onClick={() => setMobileMenuOpen(false)}
                    className="text-sm font-medium text-[#5C554C] hover:text-[#1A1613] py-3"
                  >
                    Collector Account ({session.user.name || session.user.email})
                  </Link>
                  {(session.user.role === 'OWNER' || session.user.role === 'STAFF') && (
                    <Link
                      href={PATHS.admin.dashboard}
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-sm font-semibold text-[#B58A3C] py-3 flex items-center justify-between"
                    >
                      <span>Gallery Backoffice Admin Panel</span>
                      <span>→</span>
                    </Link>
                  )}
                </>
              ) : (
                <Link
                  href={PATHS.account.login()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-sm font-medium text-[#5C554C] hover:text-[#1A1613] py-3"
                >
                  Sign In / Create Account
                </Link>
              )}
            </nav>
            <div className="pt-4 text-xs text-[#8A8175] border-t border-[#EDE6DA] space-y-1">
              <p className="font-semibold text-[#1A1613]">Shreenath Art Work Gallery</p>
              <p>Opposite Temple Gate, Nathdwara, Rajasthan 313301</p>
              <p>Direct Concierge: +91 9079901405</p>
            </div>
          </div>
        )}
      </header>

      {/* Live Search Modal */}
      <SearchModal isOpen={searchModalOpen} onClose={() => setSearchModalOpen(false)} />
    </>
  );
}

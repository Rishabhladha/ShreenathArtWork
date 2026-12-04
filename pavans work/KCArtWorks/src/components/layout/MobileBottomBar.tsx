'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Compass, Heart, ShoppingBag, Package } from 'lucide-react';
import { useCartStore } from '@/store/cart-store';
import { useWishlistStore } from '@/store/wishlist-store';
import { useMounted } from '@/hooks/use-mounted';
import { PATHS, isPathActive } from '@/lib/paths';

export function MobileBottomBar() {
  const mounted = useMounted();
  const pathname = usePathname();

  const cartItemCount = useCartStore((state) => state.getItemCount());
  const isCartDrawerOpen = useCartStore((state) => state.isDrawerOpen);
  const setCartDrawerOpen = useCartStore((state) => state.setDrawerOpen);
  const wishlistCount = useWishlistStore((state) => state.items.length);

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/checkout')
  ) {
    return null;
  }

  const isHomeActive = isPathActive(pathname, PATHS.home, true);
  const isCatalogActive =
    isPathActive(pathname, '/catalog') || isPathActive(pathname, '/category');
  const isWishlistActive = isPathActive(pathname, PATHS.account.wishlist);
  const isOrdersActive = isPathActive(pathname, PATHS.account.orders);

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#FFFDF8]/95 backdrop-blur-md border-t border-[#DEC99C] print:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
        <Link
          href={PATHS.home}
          prefetch={true}
          aria-current={isHomeActive ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition-colors focus-ring rounded-md ${
            isHomeActive ? 'text-[#8C6205]' : 'text-[#7A694F] hover:text-[#231C10]'
          }`}
          aria-label="Home"
        >
          <Home className={`w-5 h-5 ${isHomeActive ? 'stroke-[2.2]' : 'stroke-[1.7]'}`} aria-hidden="true" />
          <span className={`text-[10px] mt-1 font-medium ${isHomeActive ? 'font-semibold text-[#8C6205]' : ''}`}>
            Home
          </span>
        </Link>

        <Link
          href={PATHS.catalog()}
          prefetch={true}
          aria-current={isCatalogActive ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition-colors focus-ring rounded-md ${
            isCatalogActive ? 'text-[#8C6205]' : 'text-[#7A694F] hover:text-[#231C10]'
          }`}
          aria-label="Catalog"
        >
          <Compass className={`w-5 h-5 ${isCatalogActive ? 'stroke-[2.2]' : 'stroke-[1.7]'}`} aria-hidden="true" />
          <span className={`text-[10px] mt-1 font-medium ${isCatalogActive ? 'font-semibold text-[#8C6205]' : ''}`}>
            Shop
          </span>
        </Link>

        <Link
          href={PATHS.account.wishlist}
          prefetch={true}
          aria-current={isWishlistActive ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition-colors focus-ring rounded-md ${
            isWishlistActive ? 'text-[#8C6205]' : 'text-[#7A694F] hover:text-[#231C10]'
          }`}
          aria-label={mounted ? `Wishlist with ${wishlistCount} paintings` : 'Wishlist'}
        >
          <div className="relative">
            <Heart
              className={`w-5 h-5 ${isWishlistActive ? 'stroke-[2.2] fill-[#9E7205]' : 'stroke-[1.7]'}`}
              aria-hidden="true"
            />
            {mounted && wishlistCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 text-[9px] bg-[#9E7205] text-white flex items-center justify-center rounded-full font-bold leading-none">
                {wishlistCount}
              </span>
            )}
          </div>
          <span className={`text-[10px] mt-1 font-medium ${isWishlistActive ? 'font-semibold text-[#8C6205]' : ''}`}>
            Saved
          </span>
        </Link>

        <button
          type="button"
          onClick={() => setCartDrawerOpen(true)}
          aria-expanded={isCartDrawerOpen}
          aria-controls="cart-drawer"
          className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition-colors focus-ring rounded-md ${
            isCartDrawerOpen ? 'text-[#8C6205]' : 'text-[#7A694F] hover:text-[#231C10]'
          }`}
          aria-label={mounted ? `Open shopping cart with ${cartItemCount} items` : 'Shopping Cart'}
        >
          <div className="relative">
            <ShoppingBag
              className={`w-5 h-5 ${isCartDrawerOpen ? 'stroke-[2.2]' : 'stroke-[1.7]'}`}
              aria-hidden="true"
            />
            {mounted && cartItemCount > 0 && (
              <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 text-[9px] bg-[#9E7205] text-white flex items-center justify-center rounded-full font-bold leading-none">
                {cartItemCount}
              </span>
            )}
          </div>
          <span className={`text-[10px] mt-1 font-medium ${isCartDrawerOpen ? 'font-semibold text-[#8C6205]' : ''}`}>
            Cart
          </span>
        </button>

        <Link
          href={PATHS.account.orders}
          prefetch={true}
          aria-current={isOrdersActive ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] transition-colors focus-ring rounded-md ${
            isOrdersActive ? 'text-[#8C6205]' : 'text-[#7A694F] hover:text-[#231C10]'
          }`}
          aria-label="My Orders"
        >
          <Package className={`w-5 h-5 ${isOrdersActive ? 'stroke-[2.2]' : 'stroke-[1.7]'}`} aria-hidden="true" />
          <span className={`text-[10px] mt-1 font-medium ${isOrdersActive ? 'font-semibold text-[#8C6205]' : ''}`}>
            Orders
          </span>
        </Link>
      </div>
    </nav>
  );
}

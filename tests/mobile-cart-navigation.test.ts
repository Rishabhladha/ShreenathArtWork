import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockStorage = vi.hoisted(() => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
  vi.stubGlobal('localStorage', storage);
  return store;
});

const mockUsePathname = vi.hoisted(() => vi.fn(() => '/'));

vi.mock('next/navigation', () => ({
  usePathname: mockUsePathname,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    prefetch?: boolean;
    [key: string]: unknown;
  }) => {
    const { prefetch, ...rest } = props;
    void prefetch;
    return React.createElement('a', { href, ...rest }, children);
  },
}));

import { MobileBottomBar } from '@/components/layout/MobileBottomBar';
import { useCartStore } from '@/store/cart-store';

describe('Mobile Cart & Bottom Navigation Behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage.clear();
    mockUsePathname.mockReturnValue('/');
    useCartStore.setState({
      items: [],
      isDrawerOpen: false,
      coupon: null,
      couponNotice: null,
    });
  });

  it('adds an item to cart without opening the cart drawer', () => {
    useCartStore.getState().addItem({
      productId: 'prod_1',
      variantId: 'var_1',
      title: 'Shreenathji Pichwai',
      slug: 'shreenathji-pichwai',
      image: '/placeholder-artwork.svg',
      size: '24 x 36 in',
      frame: 'Teak Frame',
      price: 150000,
      quantity: 1,
      maxStock: 3,
    });

    const state = useCartStore.getState();
    expect(state.items).toHaveLength(1);
    expect(state.getItemCount()).toBe(1);
    expect(state.isDrawerOpen).toBe(false);

    state.setDrawerOpen(true);
    expect(useCartStore.getState().isDrawerOpen).toBe(true);
  });

  it('keeps MobileBottomBar visible with all 5 navigation links on /cart and marks Cart as current', () => {
    mockUsePathname.mockReturnValue('/cart');

    const html = renderToStaticMarkup(React.createElement(MobileBottomBar));

    expect(html).toContain('aria-label="Mobile navigation"');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/catalog"');
    expect(html).toContain('href="/account/wishlist"');
    expect(html).toContain('href="/cart"');
    expect(html).toContain('href="/account/orders"');

    expect(html).toContain('Home');
    expect(html).toContain('Shop');
    expect(html).toContain('Saved');
    expect(html).toContain('Cart');
    expect(html).toContain('Orders');

    expect(html).toMatch(/href="\/cart"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/cart"/);
  });

  it('hides MobileBottomBar on /checkout and /admin routes', () => {
    mockUsePathname.mockReturnValue('/checkout');
    expect(renderToStaticMarkup(React.createElement(MobileBottomBar))).toBe('');

    mockUsePathname.mockReturnValue('/admin/orders');
    expect(renderToStaticMarkup(React.createElement(MobileBottomBar))).toBe('');
  });
});

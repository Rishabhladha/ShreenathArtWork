import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...props }, children),
}));

vi.mock('next/image', () => ({
  default: ({
    src,
    alt,
    fill,
    sizes,
    ...props
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    sizes?: string;
    [key: string]: unknown;
  }) => {
    void fill;
    void sizes;
    return React.createElement('img', { src, alt, ...props });
  },
}));

vi.mock('@/hooks/use-mounted', () => ({
  useMounted: () => true,
}));

vi.mock('@/hooks/use-site-settings', () => ({
  useSiteSettings: () => ({
    standardShippingCharge: 19900,
    gstEnabled: false,
    gstRatePercent: 0,
    fetchSettings: vi.fn(),
  }),
}));

vi.mock('@/components/shop/CouponControl', () => ({
  CouponControl: () => React.createElement('div', { 'data-testid': 'coupon-control' }),
}));

vi.mock('@/store/cart-store', () => ({
  useCartStore: () => ({
    items: [
      {
        id: 'prod_1-var_1',
        productId: 'prod_1',
        variantId: 'var_1',
        title: 'Shreenathji Pichwai',
        slug: 'shreenathji-pichwai',
        image: '/placeholder-artwork.svg',
        size: '24 x 36 in',
        frame: 'Teak Frame',
        price: 150000,
        quantity: 2,
        maxStock: 5,
      },
    ],
    updateQuantity: vi.fn(),
    removeItem: vi.fn(),
    clearCart: vi.fn(),
    coupon: null,
    getSubtotal: () => 300000,
  }),
}));

import CartPage from '@/app/(shop)/cart/page';

describe('Mobile Cart Item Layout', () => {
  it('renders cart item cards with image on the left and details on the right on mobile', () => {
    const html = renderToStaticMarkup(React.createElement(CartPage));

    expect(html).toContain('<article');
    expect(html).toContain('grid-cols-[5rem_minmax(0,1fr)]');
    expect(html).not.toMatch(/<article[^>]*class="[^"]*\bflex-col\b/);
    expect(html).toContain('col-span-2 sm:col-span-1');
    expect(html).toContain('Shreenathji Pichwai');
    expect(html).toContain('24 x 36 in');
    expect(html).toContain('Teak Frame');
  });
});

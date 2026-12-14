import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const mockSearchParams = vi.hoisted(() => ({ value: new URLSearchParams() }));
const mockFetch = vi.hoisted(() => vi.fn());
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

const mockPrisma = vi.hoisted(() => ({
  order: { findUnique: vi.fn() },
  siteSettings: { findFirst: vi.fn() },
}));
const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockSyncAccountCart = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => mockSearchParams.value,
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode; [key: string]: unknown }) =>
    React.createElement('a', { href, ...props }, children),
}));
vi.mock('next/image', () => ({
  default: ({ src, alt, fill, sizes, unoptimized, ...props }: { src: string; alt: string; fill?: boolean; sizes?: string; unoptimized?: boolean; [key: string]: unknown }) => {
    void fill;
    void sizes;
    return React.createElement('img', { src, alt, 'data-unoptimized': String(Boolean(unoptimized)), ...props });
  },
}));
vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('@/lib/auth', () => ({ getServerAuthSession: mockGetServerAuthSession }));
vi.mock('@/lib/account-session', async () => {
  const actual = await vi.importActual<typeof import('@/lib/account-session')>('@/lib/account-session');
  return {
    ...actual,
    syncAccountCart: mockSyncAccountCart,
  };
});
vi.mock('@/hooks/use-mounted', () => ({ useMounted: () => true }));
vi.mock('@/hooks/use-site-settings', () => ({
  useSiteSettings: Object.assign(
    () => ({
      standardShippingCharge: 19900,
      gstEnabled: true,
      gstRatePercent: 12,
      fetchSettings: vi.fn(),
    }),
    { setState: vi.fn() }
  ),
}));
vi.mock('@/components/shop/CouponControl', () => ({
  CouponControl: () => React.createElement('div', { 'data-testid': 'coupon' }),
}));
vi.mock('@/components/shop/PrintInvoiceButton', () => ({
  PrintInvoiceButton: () => React.createElement('button', null, 'Print'),
}));
vi.mock('@/components/shop/CopyReferenceButton', () => ({
  CopyReferenceButton: () => React.createElement('button', null, 'Copy'),
}));

import SimulatorLayout, { metadata as simulatorMetadata, dynamic as simulatorDynamic } from '@/app/(shop)/checkout/simulator/layout';
import PaymentSimulatorPage from '@/app/(shop)/checkout/simulator/page';
import OrderConfirmedPage from '@/app/(shop)/checkout/order-confirmed/page';
import { useCartStore } from '@/store/cart-store';

describe('Task 5 Checkout UI, Cart Store/Drawer, Invoices & Auth Page UX', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage.clear();
    mockSearchParams.value = new URLSearchParams();
    vi.stubGlobal('fetch', mockFetch);
    useCartStore.setState({
      items: [],
      isDrawerOpen: false,
      coupon: null,
      couponNotice: null,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('blocks /checkout/simulator in production unless ALLOW_SIMULATED_PAYMENTS=true and avoids ₹NaN', () => {
    expect(simulatorDynamic).toBe('force-dynamic');
    expect(simulatorMetadata.robots).toEqual({ index: false, follow: false });

    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ALLOW_SIMULATED_PAYMENTS', '');
    expect(() =>
      SimulatorLayout({ children: React.createElement('div', null, 'Sim') })
    ).toThrow('NEXT_NOT_FOUND');

    vi.stubEnv('ALLOW_SIMULATED_PAYMENTS', 'true');
    expect(
      SimulatorLayout({ children: React.createElement('div', null, 'Sim') })
    ).toBeTruthy();

    vi.stubEnv('NODE_ENV', 'test');
    mockSearchParams.value = new URLSearchParams('orderId=o1&providerOrderId=po1&orderNumber=ORD-1&amount=abc');
    const html = renderToStaticMarkup(React.createElement(PaymentSimulatorPage));
    expect(html).not.toContain('NaN');
    expect(html).toContain('₹0');
  });

  it('guards Razorpay constructor, payment.failed, script cleanup, zeroTotalConfirmed, and draft preservation in checkout/page.tsx', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/app/(shop)/checkout/page.tsx'), 'utf8');
    expect(src).toContain("data.paymentMethod === 'COD' || data.zeroTotalConfirmed");
    expect(src).toContain("typeof RazorpayConstructor !== 'function'");
    expect(src).toContain("rzp.on('payment.failed'");
    expect(src).toContain('script.remove()');
    const simBlockStart = src.indexOf('if (data.isSimulated)');
    const simBlockEnd = src.indexOf('} else {', simBlockStart);
    expect(src.slice(simBlockStart, simBlockEnd)).not.toContain('clearCheckoutDraft()');
  });

  it('computes GST and unoptimized SVG fallback images consistently in CartDrawer', async () => {
    vi.resetModules();
    vi.doMock('@/store/cart-store', () => ({
      useCartStore: () => ({
        items: [
          {
            id: 'p1-v1',
            productId: 'p1',
            variantId: 'v1',
            title: 'Shreenathji Pichwai',
            slug: 'shreenathji-pichwai',
            image: '/placeholder-artwork.svg',
            size: '24 x 36 in',
            frame: 'Teak Frame',
            price: 112000,
            quantity: 1,
            maxStock: 2,
          },
        ],
        coupon: null,
        isDrawerOpen: true,
        setDrawerOpen: vi.fn(),
        updateQuantity: vi.fn(),
        removeItem: vi.fn(),
        getSubtotal: () => 112000,
      }),
    }));

    const { CartDrawer } = await import('@/components/layout/CartDrawer');
    const html = renderToStaticMarkup(React.createElement(CartDrawer));
    expect(html).toContain('GST (12% included)');
    expect(html).toContain('₹1,120');
    expect(html).toContain('₹199');
    expect(html).toContain('₹1,319');
    expect(html).toContain('data-unoptimized="true"');
    vi.doUnmock('@/store/cart-store');
  });

  it('guards maxStock <= 0, syncs clamped delta on addItem, and sanitizes hydrated items in cart-store', () => {
    // maxStock <= 0 is rejected completely
    useCartStore.getState().addItem({
      productId: 'p1',
      variantId: 'v_oos',
      title: 'Out of Stock',
      slug: 'oos',
      image: '/a.jpg',
      size: '10x12',
      frame: 'None',
      price: 50000,
      quantity: 1,
      maxStock: 0,
    });
    expect(useCartStore.getState().items).toHaveLength(0);
    expect(mockSyncAccountCart).not.toHaveBeenCalled();

    // Add 2 of maxStock 3 -> syncs delta 2
    useCartStore.getState().addItem({
      productId: 'p1',
      variantId: 'v1',
      title: 'Pichwai',
      slug: 'pichwai',
      image: '/a.jpg',
      size: '24x36',
      frame: 'None',
      price: 100000,
      quantity: 2,
      maxStock: 3,
    });
    expect(mockSyncAccountCart).toHaveBeenLastCalledWith('POST', {
      productId: 'p1',
      variantId: 'v1',
      quantity: 2,
      mode: 'add',
    });

    // Add 5 more when maxStock is 3 -> clamps to 3 and syncs delta 1
    useCartStore.getState().addItem({
      productId: 'p1',
      variantId: 'v1',
      title: 'Pichwai',
      slug: 'pichwai',
      image: '/a.jpg',
      size: '24x36',
      frame: 'None',
      price: 100000,
      quantity: 5,
      maxStock: 3,
    });
    expect(useCartStore.getState().items[0].quantity).toBe(3);
    expect(mockSyncAccountCart).toHaveBeenLastCalledWith('POST', {
      productId: 'p1',
      variantId: 'v1',
      quantity: 1,
      mode: 'add',
    });

    // Add again when already at maxStock -> delta 0, no syncAccountCart call
    mockSyncAccountCart.mockClear();
    useCartStore.getState().addItem({
      productId: 'p1',
      variantId: 'v1',
      title: 'Pichwai',
      slug: 'pichwai',
      image: '/a.jpg',
      size: '24x36',
      frame: 'None',
      price: 100000,
      quantity: 1,
      maxStock: 3,
    });
    expect(mockSyncAccountCart).not.toHaveBeenCalled();

    // hydrateItems drops zero-stock items and clamps over-stock quantities
    useCartStore.getState().hydrateItems([
      {
        id: 'p1-v1',
        productId: 'p1',
        variantId: 'v1',
        title: 'Pichwai',
        slug: 'pichwai',
        image: '/a.jpg',
        size: '24x36',
        frame: 'None',
        price: 100000,
        quantity: 9,
        maxStock: 2,
      },
      {
        id: 'p2-v2',
        productId: 'p2',
        variantId: 'v2',
        title: 'Sold Out',
        slug: 'sold-out',
        image: '/b.jpg',
        size: '12x16',
        frame: 'None',
        price: 50000,
        quantity: 1,
        maxStock: 0,
      },
    ]);
    expect(useCartStore.getState().items).toHaveLength(1);
    expect(useCartStore.getState().items[0].quantity).toBe(2);
  });

  it('displays GST Included on order-confirmed when order.tax > 0', async () => {
    mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'usr_1' } });
    mockPrisma.order.findUnique.mockResolvedValueOnce({
      id: 'ord_1',
      orderNumber: 'ORD-2026-101',
      userId: 'usr_1',
      customerName: 'Asha',
      customerPhone: '9876543210',
      shippingAddress: JSON.stringify({
        customerName: 'Asha',
        customerPhone: '9876543210',
        addressLine1: '12 Main Rd',
        city: 'Jaipur',
        state: 'Rajasthan',
        postalCode: '302001',
      }),
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      subtotal: 100000,
      discount: 0,
      shippingFee: 19900,
      tax: 10714,
      total: 119900,
      items: [],
      payments: [],
    });
    mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);

    const html = renderToStaticMarkup(
      await OrderConfirmedPage({ searchParams: Promise.resolve({ orderNumber: 'ORD-2026-101' }) })
    );
    expect(html).toContain('GST Included');
    expect(html).toContain('₹107');
  });

  it('hardens login callbackUrl preservation, register getSafeRedirectUrl, and forgot-password devOtp gating', () => {
    const loginSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(shop)/account/login/page.tsx'), 'utf8');
    expect(loginSrc).toContain('(!rawCallbackUrl || callbackUrl === PATHS.account.profile)');

    const registerSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(shop)/account/register/page.tsx'), 'utf8');
    expect(registerSrc).toContain('getSafeRedirectUrl');

    const forgotSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(shop)/account/forgot-password/page.tsx'), 'utf8');
    expect(forgotSrc).toContain("process.env.NODE_ENV !== 'production' && data.devOtp");
    expect(forgotSrc).toContain("process.env.NODE_ENV !== 'production' && devCodeHint");
  });
});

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

const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockPrisma = vi.hoisted(() => ({
  order: {
    findUnique: vi.fn(),
  },
  siteSettings: {
    findFirst: vi.fn(),
  },
}));

vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock('@/lib/auth', () => ({
  getServerAuthSession: mockGetServerAuthSession,
}));

vi.mock('@/lib/prisma', () => ({
  default: mockPrisma,
}));

import { useCartStore } from '../src/store/cart-store';
import { savedAddressSchema } from '../src/lib/validators';
import CustomerOrderDetailPage from '../src/app/(shop)/account/orders/[id]/page';

describe('UX Polish Behaviors', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStorage.clear();
    useCartStore.setState({
      items: [],
      isDrawerOpen: false,
      coupon: null,
      couponNotice: null,
    });
  });

  describe('Cart Store Coupon Notice', () => {
    it('sets couponNotice when subtotal drops below minOrderValue and clears it on request', () => {
      const store = useCartStore.getState();
      store.addItem({
        productId: 'prod_1',
        variantId: 'var_1',
        title: 'Kamal Talai Pichwai',
        slug: 'kamal-talai-pichwai',
        image: '/placeholder-artwork.svg',
        size: '24 x 36 in',
        frame: 'Teak Frame',
        price: 100000, // ₹1,000
        quantity: 2, // ₹2,000
        maxStock: 5,
      });

      store.applyCoupon({
        code: 'FESTIVE10',
        discountType: 'PERCENT',
        discountValue: 10,
        discountAmount: 20000,
        minOrderValue: 150000, // ₹1,500 minimum
      });

      expect(useCartStore.getState().coupon?.code).toBe('FESTIVE10');
      expect(useCartStore.getState().couponNotice).toBeNull();

      // Reduce quantity to 1 -> subtotal ₹1,000 < ₹1,500
      useCartStore.getState().updateQuantity('prod_1-var_1', 1);

      const updated = useCartStore.getState();
      expect(updated.coupon).toBeNull();
      expect(updated.couponNotice).toContain('FESTIVE10');
      expect(updated.couponNotice).toContain('₹1,500');

      updated.clearCouponNotice();
      expect(useCartStore.getState().couponNotice).toBeNull();
    });
  });

  describe('Saved Address Schema', () => {
    it('normalizes valid 10-digit phone and 6-digit PIN code', () => {
      const parsed = savedAddressSchema.parse({
        name: 'Meera Bai',
        phone: '+91 9876543210',
        addressLine1: '10 Haveli Marg',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313 301',
      });

      expect(parsed.phone).toBe('9876543210');
      expect(parsed.postalCode).toBe('313301');
    });

    it('rejects invalid PIN codes', () => {
      const result = savedAddressSchema.safeParse({
        name: 'Meera Bai',
        phone: '9876543210',
        addressLine1: '10 Haveli Marg',
        city: 'Nathdwara',
        state: 'Rajasthan',
        postalCode: '313',
      });

      expect(result.success).toBe(false);
    });
  });

  describe('Customer Order Detail Tracking & Status History', () => {
    it('renders fulfillment progress, courier tracking, and statusHistory updates', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_owner' } });
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: '507f1f77bcf86cd799439011',
        orderNumber: 'KCA-2042',
        userId: 'user_owner',
        customerName: 'Meera Bai',
        customerEmail: 'meera@example.com',
        customerPhone: '9876543210',
        shippingAddress: JSON.stringify({
          customerName: 'Meera Bai',
          customerPhone: '9876543210',
          addressLine1: '10 Haveli Marg',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
        }),
        status: 'SHIPPED',
        paymentMethod: 'ONLINE',
        paymentStatus: 'PAID',
        courierName: 'Blue Dart',
        trackingNumber: 'BD-99887766',
        subtotal: 250000,
        discount: 0,
        shippingFee: 0,
        tax: 26786,
        total: 250000,
        createdAt: new Date('2026-12-01T10:00:00Z'),
        items: [
          {
            id: 'item_1',
            titleSnapshot: 'Shreenathji Manorath',
            sizeSnapshot: '24 x 36 in',
            frameSnapshot: 'Teak Frame',
            priceSnapshot: 250000,
            quantity: 1,
            subtotal: 250000,
          },
        ],
        payments: [],
        statusHistory: [
          {
            id: 'hist_1',
            status: 'SHIPPED',
            note: 'Dispatched in reinforced wooden crate',
            createdAt: new Date('2026-12-01T14:30:00Z'),
          },
        ],
      });

      const el = await CustomerOrderDetailPage({
        params: Promise.resolve({ id: '507f1f77bcf86cd799439011' }),
      });
      const html = renderToStaticMarkup(el);

      expect(html).toContain('Order Status &amp; Tracking');
      expect(html).toContain('Blue Dart');
      expect(html).toContain('BD-99887766');
      expect(html).toContain('Dispatched in reinforced wooden crate');
      expect(html).toContain('no-print');
    });
  });
});

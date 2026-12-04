import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Prisma } from '@prisma/client';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockNotFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  })
);
const mockRedirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  })
);

const mockRequireAdminSession = vi.hoisted(() => vi.fn());
const mockGetServerAuthSession = vi.hoisted(() => vi.fn());
const mockLogAuditAction = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

const mockTx = vi.hoisted(() => ({
  product: {
    update: vi.fn(),
    findUnique: vi.fn(),
  },
  productImage: {
    deleteMany: vi.fn(),
    createMany: vi.fn(),
  },
  productVariant: {
    findMany: vi.fn(),
    update: vi.fn(),
    create: vi.fn(),
    delete: vi.fn(),
  },
  orderItem: {
    findMany: vi.fn(),
  },
}));

const mockPrisma = vi.hoisted(() => ({
  product: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    count: vi.fn(),
  },
  productVariant: {
    findFirst: vi.fn(),
  },
  category: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  orderItem: {
    count: vi.fn(),
  },
  address: {
    findFirst: vi.fn(),
  },
  order: {
    findUnique: vi.fn(),
    findMany: vi.fn(),
  },
  siteSettings: {
    findFirst: vi.fn(),
  },
  $transaction: vi.fn(async (cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
}));

vi.mock('@/lib/prisma', () => ({
  default: mockPrisma,
}));

vi.mock('@/lib/auth', () => ({
  requireAdminSession: mockRequireAdminSession,
  getServerAuthSession: mockGetServerAuthSession,
}));

vi.mock('@/lib/audit', () => ({
  logAuditAction: mockLogAuditAction,
}));

vi.mock('next/navigation', () => ({
  notFound: mockNotFound,
  redirect: mockRedirect,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('@/components/shop/CatalogFilterControls', () => ({
  CatalogFilterControls: () => null,
}));

vi.mock('@/components/shop/ProductCard', () => ({
  ProductCard: ({
    title,
    price,
  }: {
    title: string;
    price: number;
  }) => React.createElement('div', { 'data-testid': 'product-card', 'data-price': String(price) }, title),
}));

import { GET as getProductsGet, POST as createProductPost } from '@/app/api/admin/products/route';
import {
  GET as getProductByIdGet,
  PUT as updateProductPut,
  DELETE as deleteProductDelete,
} from '@/app/api/admin/products/[id]/route';
import { GET as getDefaultAddressGet } from '@/app/api/account/address/route';
import OrderConfirmedPage from '@/app/(shop)/checkout/order-confirmed/page';
import CustomerOrderDetailPage from '@/app/(shop)/account/orders/[id]/page';
import CatalogPage from '@/app/(shop)/catalog/page';

const VALID_OBJECT_ID = '507f1f77bcf86cd799439011';
const VALID_CAT_ID = '507f1f77bcf86cd799439022';

function makeProductPayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Shreenathji Kamal Talai',
    slug: 'shreenathji-kamal-talai',
    description: 'Hand-painted Nathdwara Pichwai artwork on cotton cloth.',
    categoryId: VALID_CAT_ID,
    medium: 'Natural stone pigment',
    dimensions: '24 x 36 in',
    featured: true,
    status: 'ACTIVE',
    images: [
      { url: '/artworks/kamal-1.jpg', altText: 'Front', displayOrder: 0, isPrimary: true },
      { url: '/artworks/kamal-2.jpg', altText: 'Detail', displayOrder: 1, isPrimary: false },
    ],
    variants: [
      { size: '24 x 36 in', frame: 'Unframed', price: 180000, sku: 'KT-1', stock: 3, isDefault: false },
      { size: '30 x 40 in', frame: 'Teak', price: 250000, sku: 'KT-2', stock: 2, isDefault: true },
    ],
    ...overrides,
  };
}

describe('M3 Production Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAdminSession.mockResolvedValue({
      user: { id: 'admin_1', email: 'admin@kcartworks.com', role: 'OWNER' },
    });
  });

  describe('Admin Product APIs (R2.1, R3.1, R4.2)', () => {
    it('POST /api/admin/products computes and persists defaultPrice', async () => {
      mockPrisma.product.findUnique.mockResolvedValueOnce(null);
      mockPrisma.productVariant.findFirst.mockResolvedValueOnce(null);
      mockPrisma.category.findUnique.mockResolvedValueOnce({ id: VALID_CAT_ID });
      mockPrisma.product.create.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Shreenathji Kamal Talai',
        slug: 'shreenathji-kamal-talai',
        defaultPrice: 250000,
        variants: [],
        images: [],
      });

      const req = new Request('http://localhost/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeProductPayload()),
      });

      const res = await createProductPost(req);
      expect(res.status).toBe(200);
      expect(mockPrisma.product.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            defaultPrice: 250000,
          }),
        })
      );
    });

    it('PUT /api/admin/products/[id] returns 404 when product does not exist', async () => {
      mockPrisma.product.findFirst.mockResolvedValueOnce(null);
      mockPrisma.productVariant.findFirst.mockResolvedValueOnce(null);
      mockPrisma.category.findUnique.mockResolvedValueOnce({ id: VALID_CAT_ID });
      mockPrisma.product.findUnique.mockResolvedValueOnce(null);

      const req = new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeProductPayload()),
      });

      const res = await updateProductPut(req, {
        params: Promise.resolve({ id: VALID_OBJECT_ID }),
      });

      expect(res.status).toBe(404);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('PUT /api/admin/products/[id] runs inside $transaction, uses createMany, updates defaultPrice, and retires vs deletes obsolete variants', async () => {
      mockPrisma.product.findFirst.mockResolvedValueOnce(null);
      mockPrisma.productVariant.findFirst.mockResolvedValueOnce(null);
      mockPrisma.category.findUnique.mockResolvedValueOnce({ id: VALID_CAT_ID });
      mockPrisma.product.findUnique.mockResolvedValueOnce({ id: VALID_OBJECT_ID });

      mockTx.product.update.mockResolvedValueOnce({ id: VALID_OBJECT_ID });
      mockTx.productImage.deleteMany.mockResolvedValueOnce({ count: 1 });
      mockTx.productImage.createMany.mockResolvedValueOnce({ count: 2 });
      mockTx.productVariant.findMany.mockResolvedValueOnce([
        { id: 'var_keep', sku: 'KT-1' },
        { id: 'var_ref', sku: 'OLD-REF' },
        { id: 'var_unref', sku: 'OLD-UNREF' },
      ]);
      mockTx.orderItem.findMany.mockResolvedValueOnce([{ variantId: 'var_ref' }]);
      mockTx.product.findUnique.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Shreenathji Kamal Talai',
        defaultPrice: 250000,
        variants: [],
        images: [],
        category: null,
      });

      const req = new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(makeProductPayload()),
      });

      const res = await updateProductPut(req, {
        params: Promise.resolve({ id: VALID_OBJECT_ID }),
      });

      expect(res.status).toBe(200);
      expect(mockPrisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { timeout: 15000 });
      expect(mockTx.product.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: VALID_OBJECT_ID },
          data: expect.objectContaining({ defaultPrice: 250000 }),
        })
      );
      expect(mockTx.productImage.deleteMany).toHaveBeenCalledWith({
        where: { productId: VALID_OBJECT_ID },
      });
      expect(mockTx.productImage.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({ productId: VALID_OBJECT_ID, url: '/artworks/kamal-1.jpg' }),
          expect.objectContaining({ productId: VALID_OBJECT_ID, url: '/artworks/kamal-2.jpg' }),
        ]),
      });
      expect(mockTx.orderItem.findMany).toHaveBeenCalledWith({
        where: { variantId: { in: ['var_ref', 'var_unref'] } },
        select: { variantId: true },
      });
      expect(mockTx.productVariant.update).toHaveBeenCalledWith({
        where: { id: 'var_ref' },
        data: { stock: 0, isDefault: false },
      });
      expect(mockTx.productVariant.delete).toHaveBeenCalledWith({
        where: { id: 'var_unref' },
      });
      expect(mockLogAuditAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'UPDATE_PRODUCT', entityId: VALID_OBJECT_ID })
      );
    });

    it('DELETE /api/admin/products/[id] archives product when referenced by order items', async () => {
      mockPrisma.product.findUnique.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Referenced Pichwai',
      });
      mockPrisma.orderItem.count.mockResolvedValueOnce(2);
      mockPrisma.product.update.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Referenced Pichwai',
        status: 'ARCHIVED',
        featured: false,
      });

      const res = await deleteProductDelete(
        new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, { method: 'DELETE' }),
        { params: Promise.resolve({ id: VALID_OBJECT_ID }) }
      );
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toMatchObject({ success: true, archived: true });
      expect(mockPrisma.product.update).toHaveBeenCalledWith({
        where: { id: VALID_OBJECT_ID },
        data: { status: 'ARCHIVED', featured: false },
      });
      expect(mockPrisma.product.delete).not.toHaveBeenCalled();
      expect(mockLogAuditAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'ARCHIVE_PRODUCT', entityId: VALID_OBJECT_ID })
      );
    });

    it('DELETE /api/admin/products/[id] deletes product when unreferenced by order items', async () => {
      mockPrisma.product.findUnique.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Unreferenced Pichwai',
      });
      mockPrisma.orderItem.count.mockResolvedValueOnce(0);
      mockPrisma.product.delete.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Unreferenced Pichwai',
      });

      const res = await deleteProductDelete(
        new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, { method: 'DELETE' }),
        { params: Promise.resolve({ id: VALID_OBJECT_ID }) }
      );
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data).toMatchObject({ success: true, archived: false });
      expect(mockPrisma.product.delete).toHaveBeenCalledWith({ where: { id: VALID_OBJECT_ID } });
      expect(mockLogAuditAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'DELETE_PRODUCT', entityId: VALID_OBJECT_ID })
      );
    });

    it('returns 401 on admin product routes when requireAdminSession returns null', async () => {
      mockRequireAdminSession.mockResolvedValue(null);

      const getListRes = await getProductsGet(new Request('http://localhost/api/admin/products'));
      const postRes = await createProductPost(
        new Request('http://localhost/api/admin/products', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(makeProductPayload()),
        })
      );
      const getOneRes = await getProductByIdGet(
        new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`),
        { params: Promise.resolve({ id: VALID_OBJECT_ID }) }
      );
      const putRes = await updateProductPut(
        new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(makeProductPayload()),
        }),
        { params: Promise.resolve({ id: VALID_OBJECT_ID }) }
      );
      const delRes = await deleteProductDelete(
        new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, { method: 'DELETE' }),
        { params: Promise.resolve({ id: VALID_OBJECT_ID }) }
      );

      expect(getListRes.status).toBe(401);
      expect(postRes.status).toBe(401);
      expect(getOneRes.status).toBe(401);
      expect(putRes.status).toBe(401);
      expect(delRes.status).toBe(401);
    });

    it('GET /api/admin/products/[id] returns 404 on Prisma P2023 invalid ObjectId', async () => {
      mockPrisma.product.findUnique.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Invalid ObjectId', {
          code: 'P2023',
          clientVersion: '6.19.3',
        })
      );

      const res = await getProductByIdGet(
        new Request('http://localhost/api/admin/products/bad-id'),
        { params: Promise.resolve({ id: 'bad-id' }) }
      );

      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'Product not found' });
    });

    it('PUT /api/admin/products/[id] skips createMany when images is [] and deletes obsolete unreferenced variants before updating SKUs', async () => {
      mockPrisma.product.findFirst.mockResolvedValueOnce(null);
      mockPrisma.productVariant.findFirst.mockResolvedValueOnce(null);
      mockPrisma.category.findUnique.mockResolvedValueOnce({ id: VALID_CAT_ID });
      mockPrisma.product.findUnique.mockResolvedValueOnce({ id: VALID_OBJECT_ID });

      mockTx.product.update.mockResolvedValueOnce({ id: VALID_OBJECT_ID });
      mockTx.productImage.deleteMany.mockResolvedValueOnce({ count: 2 });
      mockTx.productVariant.findMany.mockResolvedValueOnce([
        { id: 'var_keep', sku: 'KT-OLD' },
        { id: 'var_unref', sku: 'KT-SWAP' },
      ]);
      mockTx.orderItem.findMany.mockResolvedValueOnce([]);
      mockTx.product.findUnique.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        title: 'Shreenathji Kamal Talai',
        defaultPrice: 180000,
        variants: [],
        images: [],
        category: null,
      });

      const payload = makeProductPayload({
        images: [],
        variants: [
          {
            id: 'var_keep',
            size: '24 x 36 in',
            frame: 'Unframed',
            price: 180000,
            sku: 'KT-SWAP',
            stock: 3,
            isDefault: true,
          },
        ],
      });

      const res = await updateProductPut(
        new Request(`http://localhost/api/admin/products/${VALID_OBJECT_ID}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
        { params: Promise.resolve({ id: VALID_OBJECT_ID }) }
      );

      expect(res.status).toBe(200);
      expect(mockTx.productImage.deleteMany).toHaveBeenCalledWith({
        where: { productId: VALID_OBJECT_ID },
      });
      expect(mockTx.productImage.createMany).not.toHaveBeenCalled();
      expect(mockTx.productVariant.delete).toHaveBeenCalledWith({
        where: { id: 'var_unref' },
      });
      expect(mockTx.productVariant.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'var_keep' },
          data: expect.objectContaining({ sku: 'KT-SWAP' }),
        })
      );
      expect(mockTx.productVariant.delete.mock.invocationCallOrder[0]).toBeLessThan(
        mockTx.productVariant.update.mock.invocationCallOrder[0]
      );
    });
  });

  describe('GET /api/account/address (R3.2)', () => {
    it('returns 401 when unauthenticated', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce(null);

      const res = await getDefaultAddressGet();
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'Unauthorized' });
    });

    it('returns default-prioritized saved address for authenticated user', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_1' } });
      const savedAddress = {
        id: 'addr_1',
        name: 'Asha Mehta',
        phone: '9876543210',
        addressLine1: '12 Temple Road',
        addressLine2: null,
        landmark: 'Near Haveli',
        city: 'Udaipur',
        state: 'Rajasthan',
        postalCode: '313001',
        isDefault: true,
      };
      mockPrisma.address.findFirst.mockResolvedValueOnce(savedAddress);

      const res = await getDefaultAddressGet();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ address: savedAddress });
      expect(mockPrisma.address.findFirst).toHaveBeenCalledWith({
        where: { userId: 'user_1' },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
        select: {
          id: true,
          name: true,
          phone: true,
          addressLine1: true,
          addressLine2: true,
          landmark: true,
          city: true,
          state: true,
          postalCode: true,
          isDefault: true,
        },
      });
    });

    it('returns { address: null } when authenticated user has no saved address', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_empty' } });
      mockPrisma.address.findFirst.mockResolvedValueOnce(null);

      const res = await getDefaultAddressGet();
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ address: null });
    });
  });

  describe('Order Confirmed & Track Order Security (R1.3, R3.4)', () => {
    it('order-confirmed calls notFound() when unauthenticated or non-owner', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce(null);
      await expect(
        OrderConfirmedPage({ searchParams: Promise.resolve({ orderNumber: 'KCA-1001' }) })
      ).rejects.toThrow('NEXT_NOT_FOUND');

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_other' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'KCA-1001',
        userId: 'user_owner',
        items: [],
        payments: [],
      });

      await expect(
        OrderConfirmedPage({ searchParams: Promise.resolve({ orderNumber: 'KCA-1001' }) })
      ).rejects.toThrow('NEXT_NOT_FOUND');
    });

    it('order-confirmed renders for owning user and links to account order detail without PII', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_owner' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: 'ord_1',
        orderNumber: 'KCA-1001',
        userId: 'user_owner',
        customerName: 'Meera Bai',
        customerPhone: '9876543210',
        shippingAddress: JSON.stringify({
          customerName: 'Meera Bai',
          customerPhone: '9876543210',
          addressLine1: '10 Haveli Marg',
          city: 'Nathdwara',
          state: 'Rajasthan',
          postalCode: '313301',
        }),
        paymentStatus: 'PAID',
        paymentMethod: 'ONLINE',
        subtotal: 150000,
        discount: 0,
        shippingFee: 0,
        total: 150000,
        items: [],
        payments: [],
      });

      const el = await OrderConfirmedPage({
        searchParams: Promise.resolve({ orderNumber: 'KCA-1001' }),
      });
      const html = renderToStaticMarkup(el);

      expect(html).toContain('KCA-1001');
      expect(html).toContain('/account/orders/ord_1');
      expect(html).not.toContain('contact=');
      expect(html).not.toContain('9876543210');
    });

    it('order-confirmed calls notFound() for missing or duplicate-array orderNumber without querying DB', async () => {
      await expect(
        OrderConfirmedPage({ searchParams: Promise.resolve({}) })
      ).rejects.toThrow('NEXT_NOT_FOUND');

      await expect(
        OrderConfirmedPage({
          searchParams: Promise.resolve({ orderNumber: ['KCA-1001', 'KCA-1002'] }),
        })
      ).rejects.toThrow('NEXT_NOT_FOUND');

      expect(mockPrisma.order.findUnique).not.toHaveBeenCalled();
    });
  });

  describe('Customer Order Invoice (R2.4)', () => {
    it('calls notFound() immediately for malformed ObjectId without querying DB', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_1' } });

      await expect(
        CustomerOrderDetailPage({ params: Promise.resolve({ id: 'invalid-id' }) })
      ).rejects.toThrow('NEXT_NOT_FOUND');

      expect(mockPrisma.order.findUnique).not.toHaveBeenCalled();
    });

    it('hides GST row when gstEnabled is false and renders dynamic gstRatePercent when enabled', async () => {
      const baseOrder = {
        id: VALID_OBJECT_ID,
        orderNumber: 'KCA-3001',
        userId: 'user_1',
        customerName: 'Rohan',
        customerEmail: 'rohan@example.com',
        customerPhone: '9876543210',
        shippingAddress: JSON.stringify({
          customerName: 'Rohan',
          customerPhone: '9876543210',
          addressLine1: '21 Lake Road',
          city: 'Udaipur',
          state: 'Rajasthan',
          postalCode: '313001',
        }),
        paymentMethod: 'ONLINE',
        paymentStatus: 'PAID',
        subtotal: 100000,
        discount: 0,
        shippingFee: 0,
        tax: 15254,
        total: 100000,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        items: [],
        payments: [],
        statusHistory: [],
      };

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_1' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce(baseOrder);
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        businessName: 'Custom Gallery Name',
        address: '10 Heritage Lane',
        phone: '9998887776',
        email: 'gallery@example.com',
        gstEnabled: false,
        gstRatePercent: 18,
      });

      const hiddenHtml = renderToStaticMarkup(
        await CustomerOrderDetailPage({ params: Promise.resolve({ id: VALID_OBJECT_ID }) })
      );
      expect(hiddenHtml).not.toContain('GST Included');
      expect(hiddenHtml).toContain('Custom Gallery Name');
      expect(hiddenHtml).toContain('gallery@example.com');

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_1' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce(baseOrder);
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        businessName: 'Custom Gallery Name',
        address: '10 Heritage Lane',
        phone: '9998887776',
        email: 'gallery@example.com',
        gstEnabled: true,
        gstRatePercent: 18,
      });

      const shownHtml = renderToStaticMarkup(
        await CustomerOrderDetailPage({ params: Promise.resolve({ id: VALID_OBJECT_ID }) })
      );
      expect(shownHtml).toContain('GST Included (18%)');
    });

    it('redirects unauthenticated visitors, rejects non-owners with notFound(), and hides GST when gstRatePercent is 0', async () => {
      mockGetServerAuthSession.mockResolvedValueOnce(null);
      await expect(
        CustomerOrderDetailPage({ params: Promise.resolve({ id: VALID_OBJECT_ID }) })
      ).rejects.toThrow(
        `NEXT_REDIRECT:/account/login?callbackUrl=%2Faccount%2Forders%2F${VALID_OBJECT_ID}`
      );

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_other' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        userId: 'user_owner',
        items: [],
        payments: [],
        statusHistory: [],
      });
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);

      await expect(
        CustomerOrderDetailPage({ params: Promise.resolve({ id: VALID_OBJECT_ID }) })
      ).rejects.toThrow('NEXT_NOT_FOUND');

      mockGetServerAuthSession.mockResolvedValueOnce({ user: { id: 'user_owner' } });
      mockPrisma.order.findUnique.mockResolvedValueOnce({
        id: VALID_OBJECT_ID,
        orderNumber: 'KCA-3002',
        userId: 'user_owner',
        customerName: 'Rohan',
        customerEmail: 'rohan@example.com',
        customerPhone: '9876543210',
        shippingAddress: '{}',
        paymentMethod: 'ONLINE',
        paymentStatus: 'PAID',
        subtotal: 100000,
        discount: 0,
        shippingFee: 0,
        tax: 0,
        total: 100000,
        createdAt: new Date('2026-01-01T00:00:00Z'),
        items: [],
        payments: [],
        statusHistory: [],
      });
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        businessName: 'Custom Gallery Name',
        address: '10 Heritage Lane',
        phone: '9998887776',
        email: 'gallery@example.com',
        gstEnabled: true,
        gstRatePercent: 0,
      });

      const zeroRateHtml = renderToStaticMarkup(
        await CustomerOrderDetailPage({ params: Promise.resolve({ id: VALID_OBJECT_ID }) })
      );
      expect(zeroRateHtml).not.toContain('GST Included');
    });
  });

  describe('Catalog DB Sorting & Pagination (R3.1)', () => {
    it('sorts price-asc and price-desc directly in MongoDB with skip/take and falls back to defaultPrice', async () => {
      mockPrisma.category.findMany.mockResolvedValueOnce([]);
      mockPrisma.product.count.mockResolvedValueOnce(12);
      mockPrisma.product.findMany.mockResolvedValueOnce([
        {
          id: 'prod_1',
          title: 'Fallback Price Artwork',
          slug: 'fallback-price',
          medium: 'Pigment',
          defaultPrice: 195000,
          category: { name: 'Pichwai' },
          images: [],
          variants: [],
        },
      ]);

      const el = await CatalogPage({
        searchParams: Promise.resolve({ sort: 'price-desc', page: '2' }),
      });
      const html = renderToStaticMarkup(el);

      expect(mockPrisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ defaultPrice: 'desc' }, { createdAt: 'desc' }],
          skip: 9,
          take: 9,
        })
      );
      expect(html).toContain('data-price="195000"');
    });
  });
});

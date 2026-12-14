import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Prisma } from '@prisma/client';

const mockFindUnique = vi.hoisted(() => vi.fn());
const mockFindMany = vi.hoisted(() => vi.fn());

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers()),
}));

vi.mock('better-auth/next-js', () => ({
  nextCookies: vi.fn(() => ({ id: 'next-cookies-mock' })),
  toNextJsHandler: vi.fn(() => ({ GET: vi.fn(), POST: vi.fn() })),
}));

vi.mock('@/lib/prisma', () => ({
  default: {
    product: { findMany: mockFindMany, findUnique: mockFindUnique },
    category: { findMany: mockFindMany, delete: vi.fn() },
    order: { findUnique: mockFindUnique },
    user: { findUnique: mockFindUnique },
    coupon: { update: vi.fn(), delete: vi.fn() },
    couponRedemption: { count: vi.fn() },
  },
}));

import { isLocalHost, normalizeOrigin, resolvePort, resolveSiteUrl } from '@/lib/site-url';
import { normalizeAuthOrigin, resolveTrustedOrigins, auth } from '@/lib/auth';
import { PATHS } from '@/lib/paths';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { proxy } from '@/proxy';

const ENV_KEYS = [
  'NODE_ENV',
  'PORT',
  'NEXT_PUBLIC_SITE_URL',
  'BETTER_AUTH_URL',
  'NEXTAUTH_URL',
  'VERCEL_PROJECT_PRODUCTION_URL',
  'VERCEL_URL',
] as const;

describe('Routes & Port Configuration Audit', () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of ENV_KEYS) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
    (process.env as Record<string, string | undefined>).NODE_ENV = 'test';
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) {
        delete (process.env as Record<string, string | undefined>)[key];
      } else {
        (process.env as Record<string, string | undefined>)[key] = savedEnv[key];
      }
    }
  });

  describe('Site URL & Port Resolution', () => {
    it('resolves valid ports and falls back safely on invalid values', () => {
      expect(resolvePort(undefined)).toBe('3000');
      expect(resolvePort('3001')).toBe('3001');
      expect(resolvePort(' 8080 ')).toBe('8080');
      expect(resolvePort('0')).toBe('3000');
      expect(resolvePort('70000')).toBe('3000');
      expect(resolvePort('abc')).toBe('3000');
    });

    it('treats only real loopback hosts as local and never spoofs localhost.* domains', () => {
      expect(isLocalHost('localhost')).toBe(true);
      expect(isLocalHost('localhost:3001')).toBe(true);
      expect(isLocalHost('127.0.0.1:4000')).toBe(true);
      expect(isLocalHost('[::1]:3000')).toBe(true);
      expect(isLocalHost('localhost.evil.com')).toBe(false);
      expect(normalizeOrigin('localhost:3001')).toBe('http://localhost:3001');
      expect(normalizeOrigin('localhost.evil.com')).toBe('https://localhost.evil.com');
    });

    it('uses PORT in non-production when site URL env vars are unset and production fallback otherwise', () => {
      process.env.PORT = '3001';
      expect(resolveSiteUrl()).toBe('http://localhost:3001');

      (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
      expect(resolveSiteUrl()).toBe('https://kcartworks.com');

      process.env.BETTER_AUTH_URL = ' "https://kcartworks.com/" ';
      expect(resolveSiteUrl()).toBe('https://kcartworks.com');

      process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:4100';
      expect(resolveSiteUrl()).toBe('http://localhost:4100');
    });

    it('trusts matching localhost and 127.0.0.1 origins for custom ports in auth without trusting arbitrary Host headers', () => {
      const req = new Request('http://localhost:3001/api/auth/sign-in/email', {
        headers: {
          host: 'evil.example:3001',
          'x-forwarded-host': 'evil2.example',
        },
      });
      const origins = resolveTrustedOrigins(req);
      expect(origins).toContain('http://localhost:3001');
      expect(origins).toContain('http://127.0.0.1:3001');
      expect(origins).not.toContain('http://www.localhost:3001');
      expect(origins).not.toContain('http://evil.example:3001');
      expect(origins).not.toContain('https://evil2.example');
      expect(normalizeAuthOrigin(' "http://localhost:3001/" ')).toBe('http://localhost:3001');
    });
  });

  describe('robots.ts and sitemap.ts base URL & route encoding', () => {
    it('robots() uses BETTER_AUTH_URL / PORT instead of only NEXTAUTH_URL', () => {
      process.env.BETTER_AUTH_URL = 'http://localhost:3001';
      expect(robots().sitemap).toBe('http://localhost:3001/sitemap.xml');

      delete process.env.BETTER_AUTH_URL;
      process.env.PORT = '4050';
      expect(robots().sitemap).toBe('http://localhost:4050/sitemap.xml');
    });

    it('sitemap() resolves site URL with custom port and encodes dynamic slugs', async () => {
      process.env.BETTER_AUTH_URL = 'http://localhost:3001/';
      mockFindMany
        .mockResolvedValueOnce([{ slug: 'shreenathji & gold', updatedAt: new Date('2026-01-01') }])
        .mockResolvedValueOnce([{ slug: 'festival & utsav' }]);

      const entries = await sitemap();
      const urls = entries.map((e) => e.url);

      expect(urls).toContain('http://localhost:3001');
      expect(urls).toContain('http://localhost:3001/catalog');
      expect(urls).toContain('http://localhost:3001/product/shreenathji%20%26%20gold');
      expect(urls).toContain('http://localhost:3001/catalog?category=festival%20%26%20utsav');
    });
  });

  describe('Route Inventory Integrity (PATHS -> App Router files)', () => {
    it('every page route in PATHS maps to an existing page.tsx file', () => {
      const appDir = path.join(process.cwd(), 'src', 'app');
      const staticPagePaths = [
        PATHS.home,
        PATHS.catalog(),
        PATHS.customOrder,
        PATHS.cart,
        PATHS.checkout,
        PATHS.checkoutSimulator(),
        '/checkout/order-confirmed',
        PATHS.account.login(),
        PATHS.account.register,
        PATHS.account.forgotPassword,
        PATHS.account.verifyEmail(),
        PATHS.account.profile,
        PATHS.account.orders,
        PATHS.account.wishlist,
        PATHS.info.about,
        PATHS.info.contact,
        PATHS.info.faq,
        PATHS.info.shippingReturns,
        PATHS.info.privacy,
        PATHS.info.terms,
        PATHS.admin.dashboard,
        PATHS.admin.login(),
        PATHS.admin.products,
        PATHS.admin.productNew,
        PATHS.admin.categories,
        PATHS.admin.orders,
        PATHS.admin.customers,
        PATHS.admin.coupons,
        PATHS.admin.enquiries,
        PATHS.admin.settings,
        PATHS.admin.auditLog,
      ];

      const routeExists = (routePath: string) => {
        const clean = routePath.split('?')[0].replace(/^\/+/, '');
        const candidates = [
          path.join(appDir, clean, 'page.tsx'),
          path.join(appDir, '(shop)', clean, 'page.tsx'),
        ];
        return candidates.some((candidate) => fs.existsSync(candidate));
      };

      for (const routePath of staticPagePaths) {
        expect(routeExists(routePath), `Missing page.tsx for ${routePath}`).toBe(true);
      }

      // Dynamic page routes
      expect(fs.existsSync(path.join(appDir, '(shop)', 'product', '[slug]', 'page.tsx'))).toBe(true);
      expect(fs.existsSync(path.join(appDir, '(shop)', 'account', 'orders', '[id]', 'page.tsx'))).toBe(true);
      expect(fs.existsSync(path.join(appDir, 'admin', 'products', '[id]', 'page.tsx'))).toBe(true);
      expect(fs.existsSync(path.join(appDir, 'admin', 'orders', '[id]', 'page.tsx'))).toBe(true);
    });

    it('every API endpoint in PATHS.api maps to an existing route.ts file', () => {
      const appDir = path.join(process.cwd(), 'src', 'app');
      const staticApiPaths = [
        PATHS.api.auth.resetPassword.sendOtp,
        PATHS.api.auth.resetPassword.verifyOtp,
        PATHS.api.auth.resetPassword.reset,
        PATHS.api.auth.verifyEmail.sendOtp,
        PATHS.api.auth.verifyEmail.verifyOtp,
        PATHS.api.account.register,
        PATHS.api.account.sync,
        PATHS.api.account.cart,
        PATHS.api.account.wishlist,
        PATHS.api.account.profile,
        PATHS.api.account.address,
        PATHS.api.activity,
        PATHS.api.contact,
        PATHS.api.customOrder,
        PATHS.api.newsletter,
        PATHS.api.coupon.validate,
        PATHS.api.settings,
        PATHS.api.upload,
        PATHS.api.payments.createOrder,
        PATHS.api.payments.verify,
        PATHS.api.payments.fail,
        PATHS.api.payments.webhook,
        PATHS.api.payments.simulateSignature,
        PATHS.api.admin.products,
        PATHS.api.admin.categories,
        PATHS.api.admin.coupons,
        PATHS.api.admin.enquiries,
        PATHS.api.admin.settings,
      ];

      for (const apiPath of staticApiPaths) {
        const clean = apiPath.replace(/^\/+/, '');
        expect(fs.existsSync(path.join(appDir, clean, 'route.ts')), `Missing route.ts for ${apiPath}`).toBe(true);
      }

      expect(fs.existsSync(path.join(appDir, 'api', 'admin', 'products', '[id]', 'route.ts'))).toBe(true);
      expect(fs.existsSync(path.join(appDir, 'api', 'admin', 'orders', '[id]', 'route.ts'))).toBe(true);
      expect(fs.existsSync(path.join(appDir, 'api', 'admin', 'customers', '[id]', 'route.ts'))).toBe(true);
      expect(fs.existsSync(path.join(appDir, 'api', 'auth', '[...all]', 'route.ts'))).toBe(true);
    });
  });

  describe('proxy.ts route protection', () => {
    it('redirects unauthenticated admin requests preserving query string and port', async () => {
      const getSessionSpy = vi.spyOn(auth.api, 'getSession').mockResolvedValueOnce(null as never);
      const req = {
        method: 'GET',
        nextUrl: new URL('http://localhost:3001/admin/orders?status=PLACED'),
        url: 'http://localhost:3001/admin/orders?status=PLACED',
        headers: new Headers(),
      };

      const res = await proxy(req as never);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe(
        'http://localhost:3001/admin/login?callbackUrl=%2Fadmin%2Forders%3Fstatus%3DPLACED'
      );
      getSessionSpy.mockRestore();
    });

    it('does not treat /admin-info as an admin route and blocks /api/admin with 401', async () => {
      const getSessionSpy = vi.spyOn(auth.api, 'getSession').mockResolvedValue(null as never);

      const nonAdminReq = {
        method: 'GET',
        nextUrl: new URL('http://localhost:3001/admin-info'),
        url: 'http://localhost:3001/admin-info',
        headers: new Headers(),
      };
      const nonAdminRes = await proxy(nonAdminReq as never);
      expect(nonAdminRes.status).toBe(200);
      expect(getSessionSpy).not.toHaveBeenCalled();

      const apiAdminReq = {
        method: 'GET',
        nextUrl: new URL('http://localhost:3001/api/admin/orders/ord_1'),
        url: 'http://localhost:3001/api/admin/orders/ord_1',
        headers: new Headers(),
      };
      const apiAdminRes = await proxy(apiAdminReq as never);
      expect(apiAdminRes.status).toBe(401);

      getSessionSpy.mockRestore();
    });
  });

  describe('MobileBottomBar active route matching', () => {
    it('marks Shop active on /product/* routes instead of nonexistent /category', async () => {
      vi.resetModules();
      vi.doMock('next/navigation', () => ({
        usePathname: () => '/product/kamal-talai-pichwai',
      }));
      vi.doMock('next/link', () => ({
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

      const { MobileBottomBar } = await import('@/components/layout/MobileBottomBar');
      const html = renderToStaticMarkup(React.createElement(MobileBottomBar));
      expect(html).toMatch(/href="\/catalog"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/catalog"/);
      vi.doUnmock('next/navigation');
      vi.doUnmock('next/link');
    });
  });

  describe('Malformed ObjectId P2023 handling in Admin routes', () => {
    it('returns 400 instead of 500 when Prisma throws P2023 on admin customer or order route', async () => {
      const p2023 = new Prisma.PrismaClientKnownRequestError('Malformed ObjectID', {
        code: 'P2023',
        clientVersion: '6.19.3',
      });
      mockFindUnique.mockRejectedValue(p2023);

      vi.doMock('@/lib/auth', async (importOriginal) => {
        const orig = await importOriginal<typeof import('@/lib/auth')>();
        return {
          ...orig,
          requireAdminSession: vi.fn(async () => ({
            user: { id: 'admin_1', email: 'owner@kcartworks.com', role: 'OWNER', isActive: true },
          })),
        };
      });

      const { PUT: putCustomer } = await import('@/app/api/admin/customers/[id]/route');
      const custRes = await putCustomer(
        new Request('http://localhost:3001/api/admin/customers/bad-id', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isActive: false }),
        }),
        { params: Promise.resolve({ id: 'bad-id' }) }
      );
      expect(custRes.status).toBe(400);

      const { PUT: putOrder } = await import('@/app/api/admin/orders/[id]/route');
      const ordRes = await putOrder(
        new Request('http://localhost:3001/api/admin/orders/bad-id', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'save_notes', internalNotes: 'test' }),
        }),
        { params: Promise.resolve({ id: 'bad-id' }) }
      );
      expect(ordRes.status).toBe(400);

      vi.doUnmock('@/lib/auth');
    });
  });
});

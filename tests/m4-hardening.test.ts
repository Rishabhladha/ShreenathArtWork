import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Role } from '@prisma/client';

const mockRequireOwnerSession = vi.hoisted(() => vi.fn());
const mockRequireAdminSession = vi.hoisted(() => vi.fn());
const mockLogAuditAction = vi.hoisted(() => vi.fn());
const mockRedirect = vi.hoisted(() =>
  vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  })
);
const mockUsePathname = vi.hoisted(() => vi.fn(() => '/admin'));

const mockPrisma = vi.hoisted(() => ({
  siteSettings: {
    upsert: vi.fn(),
    findFirst: vi.fn(),
  },
  order: {
    count: vi.fn(),
    aggregate: vi.fn(),
    findMany: vi.fn(),
  },
  payment: {
    count: vi.fn(),
    findMany: vi.fn(),
  },
  user: {
    count: vi.fn(),
    findMany: vi.fn(),
    aggregateRaw: vi.fn(),
  },
  productVariant: {
    findMany: vi.fn(),
  },
  contactMessage: {
    count: vi.fn(),
  },
  product: {
    count: vi.fn(),
  },
}));

vi.mock('@/lib/auth', () => ({
  requireOwnerSession: mockRequireOwnerSession,
  requireAdminSession: mockRequireAdminSession,
}));

vi.mock('@/lib/audit', () => ({
  logAuditAction: mockLogAuditAction,
}));

vi.mock('@/lib/prisma', () => ({
  default: mockPrisma,
}));

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
  usePathname: mockUsePathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/auth-client', () => ({
  useSession: () => ({ data: null }),
  signOut: vi.fn(),
}));

import { GET as getSettingsGet, PUT as updateSettingsPut } from '@/app/api/admin/settings/route';
import AdminSettingsPage from '@/app/admin/settings/page';
import AdminOrdersPage from '@/app/admin/orders/page';
import AdminCustomersPage from '@/app/admin/customers/page';
import AdminDashboardPage from '@/app/admin/page';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import ShopLayout from '@/app/(shop)/layout';
import { Header, type HeaderSiteSettings } from '@/components/layout/Header';
import { Footer, type FooterSiteSettings } from '@/components/layout/Footer';
import TermsPage from '@/app/(shop)/terms/page';
import PrivacyPolicyPage from '@/app/(shop)/privacy/page';
import ShippingReturnsPage from '@/app/(shop)/shipping-returns/page';
import ContactPage from '@/app/(shop)/contact/page';
import { PATHS } from '@/lib/paths';

const validSettingsPayload = {
  businessName: 'KC Art',
  address: 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301',
  phone: '9079901405',
  email: 'kcartworks@gmail.com',
  openingHours: 'Monday to Sunday: 9:00 AM to 8:30 PM',
  instagramUrl: 'https://instagram.com/kcartworks',
  facebookUrl: '',
  freeShippingThreshold: 500000,
  standardShippingCharge: 25000,
  gstEnabled: true,
  gstRatePercent: 12,
  codEnabled: true,
  paymentModeDisplay: 'Razorpay Secure (UPI, Cards, Netbanking)',
  announcementBarText: '',
  announcementBarActive: false,
  policyTerms: '',
  policyPrivacy: '',
  policyShipping: '',
};

describe('M4 Hardening: Settings Auth, Pagination, Dashboard Memory & SiteSettings Wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET & PUT /api/admin/settings (R4.4)', () => {
    it('GET rejects unauthenticated or non-OWNER callers with 401', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce(null);

      const res = await getSettingsGet();
      expect(res.status).toBe(401);
      expect(mockRequireAdminSession).not.toHaveBeenCalled();
      expect(mockPrisma.siteSettings.findFirst).not.toHaveBeenCalled();
    });

    it('GET returns 200 with settings for OWNER and 500 on DB error', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      const storedSettings = { id: 'settings-1', key: 'default', ...validSettingsPayload };
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(storedSettings);

      const okRes = await getSettingsGet();
      const okData = await okRes.json();
      expect(okRes.status).toBe(200);
      expect(okData).toEqual({ settings: storedSettings });

      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      mockPrisma.siteSettings.findFirst.mockRejectedValueOnce(new Error('DB connection failed'));

      const errRes = await getSettingsGet();
      expect(errRes.status).toBe(500);
    });

    it('rejects requests when requireOwnerSession returns null (unauthenticated or STAFF)', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce(null);

      const req = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validSettingsPayload),
      });

      const res = await updateSettingsPut(req);
      expect(res.status).toBe(401);
      expect(mockRequireAdminSession).not.toHaveBeenCalled();
      expect(mockPrisma.siteSettings.upsert).not.toHaveBeenCalled();
    });

    it('returns 400 on malformed JSON body', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });

      const req = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid-json',
      });

      const res = await updateSettingsPut(req);
      expect(res.status).toBe(400);
      expect(mockPrisma.siteSettings.upsert).not.toHaveBeenCalled();
    });

    it('returns 400 on Zod validation failure (e.g. javascript: social URL or negative shipping)', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });

      const req = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validSettingsPayload,
          instagramUrl: 'javascript:alert(1)',
        }),
      });

      const res = await updateSettingsPut(req);
      const data = await res.json();
      expect(res.status).toBe(400);
      expect(data.error).toMatch(/Instagram URL/i);
      expect(mockPrisma.siteSettings.upsert).not.toHaveBeenCalled();
    });

    it('normalizes empty strings to null, upserts SiteSettings, and logs audit action for OWNER', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      mockPrisma.siteSettings.upsert.mockResolvedValueOnce({
        id: 'settings-1',
        key: 'default',
        ...validSettingsPayload,
        facebookUrl: null,
        announcementBarText: null,
        policyTerms: null,
        policyPrivacy: null,
        policyShipping: null,
      });

      const req = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validSettingsPayload),
      });

      const res = await updateSettingsPut(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(mockPrisma.siteSettings.upsert).toHaveBeenCalledWith({
        where: { key: 'default' },
        update: expect.objectContaining({
          instagramUrl: 'https://instagram.com/kcartworks',
          facebookUrl: null,
          announcementBarText: null,
          policyTerms: null,
          policyPrivacy: null,
          policyShipping: null,
        }),
        create: expect.objectContaining({
          key: 'default',
          facebookUrl: null,
          announcementBarText: null,
          policyTerms: null,
        }),
      });
      expect(mockLogAuditAction).toHaveBeenCalledWith(
        expect.objectContaining({
          adminUserId: 'owner-1',
          action: 'UPDATE_SETTINGS',
          entity: 'SiteSettings',
          entityId: 'settings-1',
        })
      );
    });

    it('returns 400 on negative shipping or out-of-range GST and 500 on upsert failure', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      const negShippingReq = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validSettingsPayload,
          freeShippingThreshold: -100,
        }),
      });
      const negRes = await updateSettingsPut(negShippingReq);
      expect(negRes.status).toBe(400);
      expect(mockPrisma.siteSettings.upsert).not.toHaveBeenCalled();

      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      const badGstReq = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...validSettingsPayload,
          gstRatePercent: 105,
        }),
      });
      const gstRes = await updateSettingsPut(badGstReq);
      expect(gstRes.status).toBe(400);
      expect(mockPrisma.siteSettings.upsert).not.toHaveBeenCalled();

      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      mockPrisma.siteSettings.upsert.mockRejectedValueOnce(new Error('Write failed'));
      const dbErrReq = new Request('http://localhost:3000/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validSettingsPayload),
      });
      const errRes = await updateSettingsPut(dbErrReq);
      expect(errRes.status).toBe(500);
    });
  });

  describe('AdminSettingsPage & AdminSidebar Role Gating (R4.4)', () => {
    it('redirects unauthenticated visitors on /admin/settings to admin login', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce(null);
      mockRequireAdminSession.mockResolvedValueOnce(null);

      await expect(AdminSettingsPage()).rejects.toThrow(`NEXT_REDIRECT:${PATHS.admin.login()}`);
    });

    it('renders Owner Access Required notice for STAFF without redirect loop', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce(null);
      mockRequireAdminSession.mockResolvedValueOnce({
        user: { id: 'staff-1', email: 'staff@kcartworks.com', role: Role.STAFF },
      });

      const element = await AdminSettingsPage();
      const html = renderToStaticMarkup(element);

      expect(mockRedirect).not.toHaveBeenCalled();
      expect(html).toContain('Owner Access Required');
      expect(html).toContain(`href="${PATHS.admin.dashboard}"`);
    });

    it('renders AdminSettingsForm for OWNER with loaded SiteSettings', async () => {
      mockRequireOwnerSession.mockResolvedValueOnce({
        user: { id: 'owner-1', email: 'owner@kcartworks.com', role: Role.OWNER },
      });
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        ...validSettingsPayload,
        businessName: 'Heritage Nathdwara Studio',
      });

      const element = await AdminSettingsPage();
      const html = renderToStaticMarkup(element);

      expect(mockPrisma.siteSettings.findFirst).toHaveBeenCalledTimes(1);
      expect(html).toContain('Gallery &amp; Store Settings');
      expect(html).toContain('Heritage Nathdwara Studio');
      expect(html).toContain('Save Settings');
    });

    it('hides Settings link and empty System section in AdminSidebar for STAFF, shows for OWNER', () => {
      mockUsePathname.mockReturnValue('/admin');

      const staffHtml = renderToStaticMarkup(React.createElement(AdminSidebar, { role: Role.STAFF }));
      expect(staffHtml).not.toContain(PATHS.admin.settings);
      expect(staffHtml).not.toContain('Gallery Settings');
      expect(staffHtml).not.toContain('>System<');

      const ownerHtml = renderToStaticMarkup(React.createElement(AdminSidebar, { role: Role.OWNER }));
      expect(ownerHtml).toContain(PATHS.admin.settings);
      expect(ownerHtml).toContain('Gallery Settings');
      expect(ownerHtml).toContain('>System<');
    });
  });

  describe('Admin Pagination & Dashboard Memory (R4.1)', () => {
    it('paginates /admin/orders, validates enums, clamps page, and preserves filters', async () => {
      mockRequireAdminSession.mockResolvedValueOnce({
        user: { id: 'owner-1', role: Role.OWNER },
      });
      mockPrisma.order.count.mockResolvedValueOnce(45);
      mockPrisma.order.findMany.mockResolvedValueOnce([]);

      const element = await AdminOrdersPage({
        searchParams: Promise.resolve({
          status: 'INVALID_ENUM',
          paymentStatus: 'PAID',
          paymentMethod: 'COD',
          search: 'KCA-101',
          page: '99',
        }),
      });
      const html = renderToStaticMarkup(element);

      // Invalid status must not be passed to Prisma where; valid paymentStatus/paymentMethod must be passed
      expect(mockPrisma.order.count).toHaveBeenCalledWith({
        where: expect.objectContaining({
          paymentStatus: 'PAID',
          paymentMethod: 'COD',
        }),
      });
      const countWhere = mockPrisma.order.count.mock.calls[0][0].where;
      expect(countWhere.status).toBeUndefined();
      expect(countWhere.OR).toEqual([
        { orderNumber: { contains: 'KCA-101', mode: 'insensitive' } },
        { customerName: { contains: 'KCA-101', mode: 'insensitive' } },
        { customerPhone: { contains: 'KCA-101', mode: 'insensitive' } },
        { customerEmail: { contains: 'KCA-101', mode: 'insensitive' } },
      ]);

      // 45 items at pageSize=20 -> 3 pages -> requestedPage=99 clamps to page 3 (skip=40, take=20)
      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 40,
          take: 20,
        })
      );
      expect(html).toContain('Orders &amp; Shipments (45)');
      expect(html).toMatch(/Page <span class="[^"]*">3<\/span> of <span class="[^"]*">3<\/span>/);
      expect(html).toContain('name="paymentStatus" value="PAID"');
      expect(html).toContain('name="paymentMethod" value="COD"');
      expect(html).toContain('page=2');
      expect(html).toContain('search=KCA-101');
    });

    it('handles non-numeric page and empty results cleanly on /admin/orders', async () => {
      mockRequireAdminSession.mockResolvedValueOnce({
        user: { id: 'owner-1', role: Role.OWNER },
      });
      mockPrisma.order.count.mockResolvedValueOnce(0);
      mockPrisma.order.findMany.mockResolvedValueOnce([]);

      const element = await AdminOrdersPage({
        searchParams: Promise.resolve({ page: 'abc' }),
      });
      const html = renderToStaticMarkup(element);

      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 20,
        })
      );
      expect(html).toContain('Orders &amp; Shipments (0)');
      expect(html).toContain('No orders found');
    });

    it('paginates /admin/customers with take=20 and totalCount heading', async () => {
      mockRequireAdminSession.mockResolvedValueOnce({
        user: { id: 'owner-1', role: Role.OWNER },
      });
      mockPrisma.user.count.mockResolvedValueOnce(41);
      mockPrisma.user.findMany.mockResolvedValueOnce([]);

      const element = await AdminCustomersPage({
        searchParams: Promise.resolve({ page: '2' }),
      });
      const html = renderToStaticMarkup(element);

      expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { role: 'CUSTOMER' },
          skip: 20,
          take: 20,
        })
      );
      expect(html).toContain('Registered Customers (41)');
      expect(html).toMatch(/Page <span class="[^"]*">2<\/span> of <span class="[^"]*">3<\/span>/);
    });

    it('uses user.count and bounded queries on /admin dashboard without loading full User/Order tables', async () => {
      mockRequireAdminSession.mockResolvedValueOnce({
        user: { id: 'owner-1', role: Role.OWNER },
      });
      mockPrisma.order.count.mockResolvedValue(5);
      mockPrisma.order.aggregate.mockResolvedValue({ _sum: { total: 100000 } });
      mockPrisma.productVariant.findMany.mockResolvedValueOnce([]);
      mockPrisma.user.count.mockResolvedValueOnce(14);
      mockPrisma.order.findMany.mockResolvedValueOnce([]);
      mockPrisma.contactMessage.count.mockResolvedValueOnce(2);
      mockPrisma.product.count.mockResolvedValueOnce(8);

      const element = await AdminDashboardPage();
      const html = renderToStaticMarkup(element);

      expect(mockPrisma.user.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.order.findMany).toHaveBeenCalledTimes(1);
      expect(mockPrisma.order.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 6 })
      );
      expect(mockPrisma.user.count).toHaveBeenCalledWith({ where: { role: 'CUSTOMER' } });
      expect(html).toContain('14 accounts');
    });
  });

  describe('SiteSettings Storefront Wiring (R3.3)', () => {
    it('renders Header and Footer standalone with zero args and with custom siteSettings + safe social URLs', () => {
      mockUsePathname.mockReturnValue('/');

      const defaultHeaderHtml = renderToStaticMarkup(React.createElement(Header));
      expect(defaultHeaderHtml).toContain('KC Art');
      expect(defaultHeaderHtml).toContain('>All<');

      const customHeaderHtml = renderToStaticMarkup(
        React.createElement(
          Header as React.ComponentType<{ siteSettings?: HeaderSiteSettings | null }>,
          {
            siteSettings: {
              businessName: 'Nathdwara Heritage Arts',
            },
          }
        )
      );
      expect(customHeaderHtml).toContain('Nathdwara Heritage Arts');

      const defaultFooterHtml = renderToStaticMarkup(React.createElement(Footer));
      expect(defaultFooterHtml).toContain('KC Art');
      expect(defaultFooterHtml).toContain('Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301');
      expect(defaultFooterHtml).toContain('kcartworks@gmail.com');
      expect(defaultFooterHtml).toContain('WhatsApp');
      expect(defaultFooterHtml).not.toContain('Instagram');

      const customFooterHtml = renderToStaticMarkup(
        React.createElement(
          Footer as React.ComponentType<{ siteSettings?: FooterSiteSettings | null }>,
          {
            siteSettings: {
              businessName: 'Custom Gallery',
              address: 'Main Bazaar, Nathdwara',
              phone: '9123456789',
              email: 'hello@customgallery.in',
              openingHours: '10 AM - 7 PM',
              instagramUrl: 'https://instagram.com/customgallery',
              facebookUrl: 'https://facebook.com/customgallery',
            },
          }
        )
      );
      expect(customFooterHtml).toContain('Custom Gallery');
      expect(customFooterHtml).toContain(
        'https://wa.me/919123456789?text=Hi!%20I&#x27;m%20interested%20in%20your%20artwork.%20Could%20you%20please%20assist%20me%3F'
      );
      expect(customFooterHtml).toContain('mailto:hello@customgallery.in');
      expect(customFooterHtml).toMatch(
        /<a[^>]*href="https:\/\/instagram\.com\/customgallery"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/
      );
      expect(customFooterHtml).toMatch(
        /<a[^>]*href="https:\/\/facebook\.com\/customgallery"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/
      );

      const unsafeFooterHtml = renderToStaticMarkup(
        React.createElement(
          Footer as React.ComponentType<{ siteSettings?: FooterSiteSettings | null }>,
          {
            siteSettings: {
              facebookUrl: 'javascript:alert(1)',
            },
          }
        )
      );
      expect(unsafeFooterHtml).not.toContain('javascript:alert(1)');
    });

    it('renders ShopLayout with active/inactive announcement bar, null settings, and DB error fallback', async () => {
      mockUsePathname.mockReturnValue('/');

      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        ...validSettingsPayload,
        businessName: 'Utsav Gallery',
        announcementBarActive: true,
        announcementBarText: 'Festive Dispatch Open',
      });
      const activeLayoutHtml = renderToStaticMarkup(
        await ShopLayout({ children: React.createElement('div', null, 'Shop Child') })
      );
      expect(activeLayoutHtml).toContain('Festive Dispatch Open');
      expect(activeLayoutHtml).toContain('Utsav Gallery');
      expect(activeLayoutHtml).toContain('Shop Child');

      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        ...validSettingsPayload,
        announcementBarActive: false,
        announcementBarText: 'Hidden Announcement',
      });
      const inactiveLayoutHtml = renderToStaticMarkup(
        await ShopLayout({ children: React.createElement('div', null, 'Shop Child') })
      );
      expect(inactiveLayoutHtml).not.toContain('Hidden Announcement');
      expect(inactiveLayoutHtml).not.toContain('aria-label="Gallery announcement"');

      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce(null);
      const nullLayoutHtml = renderToStaticMarkup(
        await ShopLayout({ children: React.createElement('div', null, 'Shop Child') })
      );
      expect(nullLayoutHtml).not.toContain('aria-label="Gallery announcement"');
      expect(nullLayoutHtml).not.toContain('Free insured delivery across India');
      expect(nullLayoutHtml).toContain('KC Art');

      mockPrisma.siteSettings.findFirst.mockRejectedValueOnce(new Error('DB offline'));
      const errLayoutHtml = renderToStaticMarkup(
        await ShopLayout({ children: React.createElement('div', null, 'Shop Child') })
      );
      expect(errLayoutHtml).not.toContain('aria-label="Gallery announcement"');
      expect(errLayoutHtml).toContain('KC Art');
    });

    it('renders Contact, Terms, Privacy, and Shipping-Returns pages from SiteSettings safely', async () => {
      mockPrisma.siteSettings.findFirst.mockResolvedValue({
        businessName: 'Shree Atelier',
        address: 'Motimahal Chowk, Nathdwara',
        phone: '9829001122',
        email: 'desk@shreeatelier.in',
        openingHours: '10:00 AM to 6:00 PM',
        instagramUrl: 'https://instagram.com/shreeatelier',
        facebookUrl: 'https://facebook.com/shreeatelier',
        freeShippingThreshold: 750000,
        standardShippingCharge: 35000,
        codEnabled: false,
        policyTerms: '<script>xss()</script>\n\nCustom terms paragraph.',
        policyPrivacy: 'Custom privacy notice.',
        policyShipping: 'Custom shipping dispatch notice.',
      });

      const contactHtml = renderToStaticMarkup(await ContactPage());
      expect(contactHtml).toContain('Shree Atelier');
      expect(contactHtml).toContain('Motimahal Chowk, Nathdwara');
      expect(contactHtml).toContain('https://maps.google.com/?q=Motimahal%20Chowk%2C%20Nathdwara');
      expect(contactHtml).toContain('https://wa.me/919829001122');
      expect(contactHtml).toMatch(
        /<a[^>]*href="https:\/\/instagram\.com\/shreeatelier"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/
      );
      expect(contactHtml).toMatch(
        /<a[^>]*href="https:\/\/facebook\.com\/shreeatelier"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/
      );

      const termsHtml = renderToStaticMarkup(await TermsPage());
      expect(termsHtml).toContain('Shree Atelier');
      expect(termsHtml).toContain('desk@shreeatelier.in');
      expect(termsHtml).toContain('9829001122');
      expect(termsHtml).toContain('Cash on Delivery (COD) is currently unavailable');
      expect(termsHtml).not.toContain('Cash on Delivery (COD) orders are confirmed');
      expect(termsHtml).toContain('Gallery Policy Notice');
      expect(termsHtml).toContain('&lt;script&gt;xss()&lt;/script&gt;');
      expect(termsHtml).not.toContain('<script>xss()</script>');

      const privacyHtml = renderToStaticMarkup(await PrivacyPolicyPage());
      expect(privacyHtml).toContain('Grievance Officer, Shree Atelier');
      expect(privacyHtml).toContain('desk@shreeatelier.in');
      expect(privacyHtml).toContain('Gallery Privacy Notice');

      const shippingHtml = renderToStaticMarkup(await ShippingReturnsPage());
      expect(shippingHtml).toContain('₹350');
      expect(shippingHtml).not.toContain('Free Insured Shipping');
      expect(shippingHtml).toContain('Cash on Delivery (COD) is currently unavailable');
      expect(shippingHtml).toContain('Gallery Shipping Notice');
    });

    it('handles null, rejected findFirst, unsafe social URLs, non-digit phones, and whitespace policies on storefront pages', async () => {
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        businessName: 'Safe Gallery',
        phone: '+',
        instagramUrl: 'javascript:alert(1)',
        facebookUrl: 'data:text/html,xss',
        policyPrivacy: '   \n\n   ',
        policyShipping: '   \t\n   ',
      });
      const sanitizedContactHtml = renderToStaticMarkup(await ContactPage());
      expect(sanitizedContactHtml).toContain('href="tel:9079901405"');
      expect(sanitizedContactHtml).not.toContain('javascript:alert(1)');
      expect(sanitizedContactHtml).not.toContain('data:text/html');

      mockPrisma.siteSettings.findFirst.mockResolvedValue({
        businessName: 'Safe Gallery',
        policyPrivacy: '   \n\n   ',
        policyShipping: '   \t\n   ',
      });
      const wsPrivacyHtml = renderToStaticMarkup(await PrivacyPolicyPage());
      expect(wsPrivacyHtml).not.toContain('Gallery Privacy Notice');
      const wsShippingHtml = renderToStaticMarkup(await ShippingReturnsPage());
      expect(wsShippingHtml).not.toContain('Gallery Shipping Notice');

      mockPrisma.siteSettings.findFirst.mockResolvedValue(null);
      expect(renderToStaticMarkup(await ContactPage())).toContain('KC Art');
      expect(renderToStaticMarkup(await TermsPage())).toContain('kcartworks@gmail.com');
      expect(renderToStaticMarkup(await PrivacyPolicyPage())).toContain('KC Art');
      expect(renderToStaticMarkup(await ShippingReturnsPage())).toContain('₹199');

      mockPrisma.siteSettings.findFirst.mockRejectedValue(new Error('DB error'));
      expect(renderToStaticMarkup(await ContactPage())).toContain('KC Art');
      expect(renderToStaticMarkup(await TermsPage())).toContain('9079901405');
      expect(renderToStaticMarkup(await PrivacyPolicyPage())).toContain('KC Art');
      expect(renderToStaticMarkup(await ShippingReturnsPage())).toContain('₹199');
    });

    it('never displays free shipping threshold wording on shipping-returns page', async () => {
      mockPrisma.siteSettings.findFirst.mockResolvedValueOnce({
        businessName: 'KC Art',
        phone: '9079901405',
        email: 'kcartworks@gmail.com',
        freeShippingThreshold: 0,
        standardShippingCharge: 19900,
        policyShipping: null,
      });

      const html = renderToStaticMarkup(await ShippingReturnsPage());
      expect(html).toContain('Flat shipping is');
      expect(html).toContain('₹199');
      expect(html).not.toContain('Free Insured Shipping');
      expect(html).not.toContain('Free Over ₹0');
    });
  });
});

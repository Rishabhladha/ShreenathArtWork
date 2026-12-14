import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const mockUsePathname = vi.hoisted(() => vi.fn<() => string | null>(() => '/'));
const mockPrisma = vi.hoisted(() => ({
  product: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
  },
  category: {
    findMany: vi.fn(),
  },
}));

vi.mock('@/lib/prisma', () => ({ default: mockPrisma }));
vi.mock('next/navigation', () => ({
  usePathname: mockUsePathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));
vi.mock('@/lib/auth-client', () => ({
  useSession: () => ({ data: null }),
  signOut: vi.fn(),
}));
vi.mock('next/font/google', () => ({
  Inter: () => ({ variable: '--font-sans' }),
}));

import { getSiteUrl, toAbsoluteSiteUrl } from '@/lib/site-url';
import robots from '@/app/robots';
import sitemap, { dynamic as sitemapDynamic } from '@/app/sitemap';
import manifest from '@/app/manifest';
import { GET as pwaIconGET } from '@/app/pwa-icon/[size]/route';
import { metadata as rootMetadata } from '@/app/layout';
import { metadata as catalogMetadata } from '@/app/(shop)/catalog/page';
import { metadata as customOrderMetadata } from '@/app/(shop)/custom-order/layout';
import { metadata as cartMetadata } from '@/app/(shop)/cart/layout';
import ShopErrorBoundary from '@/app/(shop)/error';
import { Footer, type FooterSiteSettings } from '@/components/layout/Footer';
import { MobileBottomBar } from '@/components/layout/MobileBottomBar';
import { ImageGallery } from '@/components/shop/ImageGallery';
import ProductDetailPage from '@/app/(shop)/product/[slug]/page';

describe('Task 6 SEO, PWA Metadata, SVG Image Optimization & Frontend Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUsePathname.mockReturnValue('/');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves canonical site URL consistently across env vars and builds absolute URLs', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
    vi.stubEnv('BETTER_AUTH_URL', '');
    vi.stubEnv('NEXTAUTH_URL', '');
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', '');
    expect(getSiteUrl()).toBe('https://kcartworks.com');

    vi.stubEnv('BETTER_AUTH_URL', ' "https://shop.kcartworks.com/" ');
    expect(getSiteUrl()).toBe('https://shop.kcartworks.com');
    expect(toAbsoluteSiteUrl('/artworks/pichwai.jpg')).toBe(
      'https://shop.kcartworks.com/artworks/pichwai.jpg'
    );
    expect(toAbsoluteSiteUrl('https://cdn.example.com/a.jpg')).toBe('https://cdn.example.com/a.jpg');
  });

  it('configures robots.ts, dynamic sitemap.ts, root layout OG images, and PWA manifest icons', async () => {
    vi.stubEnv('BETTER_AUTH_URL', 'https://gallery.kcartworks.com/');

    const robotsConfig = robots();
    expect(robotsConfig.sitemap).toBe('https://gallery.kcartworks.com/sitemap.xml');
    expect(robotsConfig.rules).toEqual([
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/api/', '/account/', '/cart', '/checkout/'],
      },
    ]);

    expect(sitemapDynamic).toBe('force-dynamic');
    mockPrisma.product.findMany.mockResolvedValueOnce([
      { slug: 'kamal talai', updatedAt: new Date('2026-01-01T00:00:00Z') },
    ]);
    mockPrisma.category.findMany.mockResolvedValueOnce([{ slug: 'pichwai & art' }]);
    const sitemapEntries = await sitemap();
    expect(sitemapEntries.some((e) => e.url === 'https://gallery.kcartworks.com/product/kamal%20talai')).toBe(true);
    expect(sitemapEntries.some((e) => e.url === 'https://gallery.kcartworks.com/catalog?category=pichwai%20%26%20art')).toBe(true);

    expect(rootMetadata.openGraph?.url).toBe('/');
    expect(rootMetadata.openGraph?.images).toBeTruthy();
    expect(rootMetadata.twitter?.images).toBeTruthy();

    const manifestData = manifest();
    const sizes = (manifestData.icons || []).map((i) => i.sizes);
    expect(sizes).toContain('32x32');
    expect(sizes).toContain('180x180');
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');

    const icon192 = await pwaIconGET(new Request('http://localhost/pwa-icon/192'), {
      params: Promise.resolve({ size: '192' }),
    });
    expect(icon192.status).toBe(200);
    expect(icon192.headers.get('content-type')).toContain('image/png');

    const iconBad = await pwaIconGET(new Request('http://localhost/pwa-icon/999'), {
      params: Promise.resolve({ size: '999' }),
    });
    expect(iconBad.status).toBe(404);
  });

  it('replaces legacy placeholder SVG copy and marks SVG fallback Images as unoptimized', () => {
    const svgContent = fs.readFileSync(path.join(process.cwd(), 'public/placeholder-artwork.svg'), 'utf8');
    expect(svgContent).toContain('KC ART');
    expect(svgContent).not.toContain('SHREENATH ART WORK');
    expect(svgContent).not.toContain('Photo to be added');

    const galleryHtml = renderToStaticMarkup(
      React.createElement(ImageGallery, { title: 'Shreenathji Pichwai', images: [] })
    );
    expect(galleryHtml).toContain('/placeholder-artwork.svg');

    const homeSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(shop)/page.tsx'), 'utf8');
    const cartSrc = fs.readFileSync(path.join(process.cwd(), 'src/app/(shop)/cart/page.tsx'), 'utf8');
    const gallerySrc = fs.readFileSync(path.join(process.cwd(), 'src/components/shop/ImageGallery.tsx'), 'utf8');
    expect(homeSrc).toContain("unoptimized={imgSrc.toLowerCase().endsWith('.svg')}");
    expect(cartSrc).toContain("unoptimized={imageSrc.toLowerCase().endsWith('.svg')}");
    expect(gallerySrc).toContain("unoptimized={activeUrl.toLowerCase().endsWith('.svg')}");
    expect(gallerySrc).toContain("unoptimized={thumbUrl.toLowerCase().endsWith('.svg')}");
  });

  it('emits absolute image URLs and min/max lowPrice/highPrice in Product JSON-LD', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://store.kcartworks.com');
    mockPrisma.product.findUnique.mockResolvedValueOnce({
      id: 'prod_1',
      title: 'Kamal Talai',
      slug: 'kamal-talai',
      description: 'Hand painted pichwai',
      medium: 'Mineral pigment',
      dimensions: '24 x 36 in',
      careInstructions: null,
      status: 'ACTIVE',
      defaultPrice: 250000,
      categoryId: 'cat_1',
      category: { id: 'cat_1', name: 'Pichwai', slug: 'pichwai' },
      images: [{ id: 'img_1', url: '/artworks/kamal.jpg', altText: 'Kamal', isPrimary: true }],
      variants: [
        { id: 'v_def', size: '24x36', frame: 'Framed', price: 250000, mrp: null, sku: 'S1', stock: 2, isDefault: true },
        { id: 'v_low', size: '18x24', frame: 'Unframed', price: 150000, mrp: null, sku: 'S2', stock: 1, isDefault: false },
        { id: 'v_high', size: '36x48', frame: 'Gold', price: 420000, mrp: null, sku: 'S3', stock: 0, isDefault: false },
      ],
    });
    mockPrisma.product.findMany.mockResolvedValueOnce([]);

    const html = renderToStaticMarkup(
      await ProductDetailPage({ params: Promise.resolve({ slug: 'kamal-talai' }) })
    );
    expect(html).toContain('https://store.kcartworks.com/artworks/kamal.jpg');
    expect(html).toContain('"lowPrice":1500');
    expect(html).toContain('"highPrice":4200');
  });

  it('renders accessible labels, Footer Instagram link, null-safe MobileBottomBar, ShopErrorBoundary, and route metadata', () => {
    const footerHtml = renderToStaticMarkup(
      React.createElement(
        Footer as React.ComponentType<{ siteSettings?: FooterSiteSettings | null }>,
        {
          siteSettings: {
            instagramUrl: 'https://instagram.com/kcartworks',
          },
        }
      )
    );
    expect(footerHtml).toContain('aria-label="Email address for newsletter"');
    expect(footerHtml).toContain('href="https://instagram.com/kcartworks"');

    const headerSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/layout/Header.tsx'), 'utf8');
    expect(headerSrc).toContain('aria-label="Search artworks"');

    mockUsePathname.mockReturnValue(null);
    const mobileBarHtml = renderToStaticMarkup(React.createElement(MobileBottomBar));
    expect(mobileBarHtml).toContain('Mobile navigation');

    const errHtml = renderToStaticMarkup(
      React.createElement(ShopErrorBoundary, {
        error: new Error('Boom'),
        reset: () => {},
      })
    );
    expect(errHtml).toContain('Try Again');
    expect(errHtml).toContain('Browse Catalog');

    expect(catalogMetadata.title).toBe('Artworks Catalog');
    expect(customOrderMetadata.title).toBe('Custom Commission Request');
    expect(cartMetadata.robots).toEqual({ index: false, follow: false });
  });
});

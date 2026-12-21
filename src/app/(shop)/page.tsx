import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import prisma from '@/lib/prisma';
import { withEdgeCache } from '@/lib/cache/edge-cache';
import { ProductCard } from '@/components/shop/ProductCard';
import { PATHS } from '@/lib/paths';
import { ArrowRight, CheckCircle2 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [featuredProducts, categories] = await withEdgeCache('home-storefront', 60, () =>
    Promise.all([
      prisma.product.findMany({
        where: { featured: true, status: 'ACTIVE' },
        select: {
          id: true,
          title: true,
          slug: true,
          defaultPrice: true,
          category: { select: { name: true } },
          images: { orderBy: { displayOrder: 'asc' }, take: 1, select: { url: true } },
          variants: {
            orderBy: { price: 'asc' },
            select: { price: true, mrp: true, stock: true, isDefault: true },
          },
        },
        take: 6,
      }),
      prisma.category.findMany({
        where: { isActive: true },
        orderBy: { displayOrder: 'asc' },
        select: {
          id: true,
          name: true,
          slug: true,
          image: true,
          _count: {
            select: {
              products: { where: { status: 'ACTIVE' } },
            },
          },
          products: {
            where: { status: 'ACTIVE' },
            take: 1,
            select: {
              images: { orderBy: { displayOrder: 'asc' }, take: 1, select: { url: true } },
            },
          },
        },
      }),
    ])
  );

  return (
    <div className="space-y-8 sm:space-y-10 pb-14">
      {/* Clean Minimal Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-7 space-y-5 lg:pt-1">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-xs font-medium">
                Nathdwara, Rajasthan
              </span>

              <h1 className="text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.1]">
                Hand-painted Shreenathji art, crafted and framed in Nathdwara.
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                Authentic Pichwai paintings, sanctum portraits, and festival works made with natural mineral pigments and 24kt gold leaf.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href={PATHS.catalog()}
                  className="btn-primary text-sm py-3 px-6 min-h-[48px]"
                >
                  <span>Browse Paintings</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href={PATHS.customOrder}
                  className="btn-secondary text-sm py-3 px-6 min-h-[48px]"
                >
                  Request Custom Size
                </Link>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>400+ Year Lineage</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>Natural Stone Pigments</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                  <span>Insured Crate Delivery</span>
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 w-full max-w-[300px] sm:max-w-[320px] mx-auto">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <div className="relative w-full aspect-[900/1341] rounded-md overflow-hidden bg-white border border-slate-200">
                  <Image
                    src="/artworks/shreenathji-shrine.jpg"
                    alt="Sacred Shreenathji shrine sanctum portrait hand painted with natural mineral pigments and real gold foil"
                    fill
                    priority={true}
                    fetchPriority="high"
                    sizes="(max-width: 1024px) 320px, 320px"
                    className="object-cover"
                  />
                </div>
                <div className="pt-3 px-1">
                  <p className="text-sm font-semibold text-slate-900">
                    Shreenathji Manorath Shringaar
                  </p>
                  <p className="text-xs text-slate-500">
                    Handspun Cotton • Antique Teak Frame
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Category - Clean Cards with Text Below Image for Legibility */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-900">
            Collections
          </h2>
          <Link
            href={PATHS.catalog()}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 py-2 min-h-[44px] focus-ring rounded-md"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {categories.map((cat) => {
            const imgSrc =
              cat.image ||
              cat.products[0]?.images[0]?.url ||
              '/placeholder-artwork.svg';
            const itemCount = cat._count.products;

            return (
              <Link
                key={cat.id}
                href={PATHS.category(cat.slug)}
                className="group bg-white rounded-lg overflow-hidden border border-slate-200 hover:border-blue-500 transition-colors focus-ring flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-50 border-b border-slate-100 overflow-hidden">
                  <Image
                    src={imgSrc}
                    alt={`${cat.name} collection`}
                    fill
                    unoptimized={imgSrc.toLowerCase().endsWith('.svg')}
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 220px"
                    className="object-cover object-center"
                  />
                </div>
                <div className="p-3">
                  <h3 className="text-sm font-semibold text-slate-900 group-hover:text-blue-600 transition-colors leading-snug">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 lining-nums tabular-nums">
                    {itemCount} {itemCount === 1 ? 'painting' : 'paintings'}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Paintings Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-semibold text-slate-900">
              Featured Paintings
            </h2>
          </div>
          <Link
            href={PATHS.catalog()}
            className="text-xs font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 py-2 min-h-[44px] focus-ring rounded-md"
          >
            <span>Explore All</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {featuredProducts.length === 0 ? (
          <p className="text-xs text-slate-500 py-10 text-center bg-white border border-slate-200 rounded-lg">
            Featured artworks are currently being updated.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredProducts.map((p) => {
              const defaultVariant = p.variants.find((v) => v.isDefault) || p.variants[0];
              const lowestVariantPrice = p.variants[0]?.price ?? defaultVariant?.price ?? 0;
              const hasPriceRange = new Set(p.variants.map((v) => v.price)).size > 1;
              const primaryImg = p.images[0]?.url || '/placeholder-artwork.svg';
              const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);

              return (
                <ProductCard
                  key={p.id}
                  id={p.id}
                  title={p.title}
                  slug={p.slug}
                  categoryName={p.category?.name}
                  price={hasPriceRange ? lowestVariantPrice : (defaultVariant?.price ?? 0)}
                  mrp={hasPriceRange ? null : defaultVariant?.mrp}
                  image={primaryImg}
                  stock={totalStock}
                  variantCount={p.variants.length}
                  hasPriceRange={hasPriceRange}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import prisma from '@/lib/prisma';
import { ProductCard } from '@/components/shop/ProductCard';
import { PATHS } from '@/lib/paths';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';

export const revalidate = 60;

export default async function HomePage() {
  const [featuredProducts, categories] = await Promise.all([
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
  ]);

  return (
    <div className="space-y-12 sm:space-y-16 pb-14">
      {/* Golden Heritage Hero */}
      <section className="border-b border-[#DEC99C] bg-[#FAF7EE] relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFDF8] text-[#8C6205] border border-[#DEC99C] text-xs font-medium shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#B8860B]" aria-hidden="true" />
                <span>Nathdwara, Rajasthan</span>
              </span>

              <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#231C10] tracking-tight leading-[1.12]">
                Hand-painted Shreenathji art, crafted and framed in Nathdwara.
              </h1>

              <p className="text-sm sm:text-base text-[#4A3E2D] leading-relaxed max-w-xl">
                Authentic Pichwai paintings, sanctum portraits, and festival works made with natural mineral pigments and 24kt gold leaf.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <Link
                  href={PATHS.catalog()}
                  className="btn-primary text-sm py-3 px-6 min-h-[48px] shadow-xs"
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

              <div className="pt-4 border-t border-[#DEC99C]/80 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-[#4A3E2D]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#9E7205] shrink-0" aria-hidden="true" />
                  <span>400+ Year Lineage</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#9E7205] shrink-0" aria-hidden="true" />
                  <span>Natural Stone Pigments</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#9E7205] shrink-0" aria-hidden="true" />
                  <span>Insured Crate Delivery</span>
                </span>
              </div>
            </div>

            <div className="lg:col-span-5 max-w-md mx-auto w-full lg:max-w-none">
              <div className="bg-[#F5EFE0] border-2 border-[#DEC99C] rounded-lg p-3 shadow-[0_16px_40px_rgba(35,28,16,0.10)]">
                <div className="relative w-full aspect-[3/4] rounded-md overflow-hidden bg-[#FFFDF8] border border-[#DEC99C]">
                  <Image
                    src="/artworks/shreenathji-shrine.jpg"
                    alt="Sacred Shreenathji shrine sanctum portrait hand painted with natural mineral pigments and real gold foil"
                    fill
                    priority={true}
                    fetchPriority="high"
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    className="object-contain"
                  />
                </div>
                <div className="pt-3 px-1">
                  <p className="font-serif text-base font-semibold text-[#231C10]">
                    Shreenathji Manorath Shringaar
                  </p>
                  <p className="text-xs text-[#7A694F]">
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
        <div className="flex items-center justify-between gap-3 border-b border-[#DEC99C] pb-3">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#231C10]">
            Collections
          </h2>
          <Link
            href={PATHS.catalog()}
            className="text-xs font-semibold text-[#8C6205] hover:text-[#7D5903] inline-flex items-center gap-1 py-2 min-h-[44px] focus-ring rounded-md"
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
                className="group bg-[#FFFDF8] rounded-lg overflow-hidden border border-[#DEC99C] hover:border-[#B8860B] hover:shadow-[0_10px_24px_rgba(184,134,11,0.12)] transition-all focus-ring flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-[#F5EFE0] border-b border-[#E8DAC0] overflow-hidden">
                  <Image
                    src={imgSrc}
                    alt={`${cat.name} collection`}
                    fill
                    sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 220px"
                    className="object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-3">
                  <h3 className="font-serif text-base font-semibold text-[#231C10] group-hover:text-[#8C6205] transition-colors leading-snug">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-[#7A694F] mt-0.5 lining-nums tabular-nums">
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
        <div className="flex items-center justify-between gap-3 border-b border-[#DEC99C] pb-3">
          <div>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#231C10]">
              Featured Paintings
            </h2>
          </div>
          <Link
            href={PATHS.catalog()}
            className="text-xs font-semibold text-[#8C6205] hover:text-[#7D5903] inline-flex items-center gap-1 py-2 min-h-[44px] focus-ring rounded-md"
          >
            <span>Explore All</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {featuredProducts.length === 0 ? (
          <p className="text-xs text-[#7A694F] py-10 text-center bg-[#FFFDF8] border border-[#DEC99C] rounded-lg">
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

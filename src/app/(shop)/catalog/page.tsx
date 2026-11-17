import React from 'react';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { ProductCard } from '@/components/shop/ProductCard';
import { CatalogSortSelect } from '@/components/shop/CatalogSortSelect';
import { Filter, SlidersHorizontal, ChevronLeft, ChevronRight, X, Sparkles } from 'lucide-react';
import { Prisma } from '@prisma/client';
import { PATHS } from '@/lib/paths';

interface CatalogPageProps {
  searchParams: Promise<{
    category?: string;
    search?: string;
    sort?: string;
    page?: string;
    minPrice?: string;
    maxPrice?: string;
    inStock?: string;
  }>;
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const params = await searchParams;
  const currentCategory = params.category || '';
  const currentSearch = params.search || '';
  const currentSort = params.sort || 'newest';
  const currentPage = Math.max(1, parseInt(params.page || '1', 10));
  const minPrice = params.minPrice ? parseInt(params.minPrice, 10) : undefined;
  const maxPrice = params.maxPrice ? parseInt(params.maxPrice, 10) : undefined;
  const inStockOnly = params.inStock === 'true';

  const pageSize = 24;

  // Build Prisma where query
  const where: Prisma.ProductWhereInput = {
    status: 'ACTIVE',
  };

  if (currentCategory) {
    where.category = { slug: currentCategory };
  }

  if (currentSearch) {
    where.OR = [
      { title: { contains: currentSearch, mode: 'insensitive' } },
      { description: { contains: currentSearch, mode: 'insensitive' } },
      { medium: { contains: currentSearch, mode: 'insensitive' } },
      { tags: { contains: currentSearch, mode: 'insensitive' } },
    ];
  }

  // Variant price / stock filters
  const variantConditions: Prisma.ProductVariantWhereInput = {};
  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceFilter: Prisma.IntFilter = {};
    if (minPrice !== undefined) priceFilter.gte = minPrice;
    if (maxPrice !== undefined) priceFilter.lte = maxPrice;
    variantConditions.price = priceFilter;
  }
  if (inStockOnly) {
    variantConditions.stock = { gt: 0 };
  }

  if (Object.keys(variantConditions).length > 0) {
    where.variants = { some: variantConditions };
  }

  // Categories for filter tabs
  const categoriesPromise = prisma.category.findMany({
    orderBy: { displayOrder: 'asc' },
    select: { id: true, name: true, slug: true },
  });

  const includeRelations = {
    category: true,
    images: { orderBy: { displayOrder: 'asc' as const }, take: 2 },
    variants: { orderBy: { price: 'asc' as const } },
  };

  // Determine database order
  let orderBy: Prisma.ProductOrderByWithRelationInput = { createdAt: 'desc' };
  if (currentSort === 'oldest') {
    orderBy = { createdAt: 'asc' };
  } else if (currentSort === 'title-asc') {
    orderBy = { title: 'asc' };
  } else if (currentSort === 'title-desc') {
    orderBy = { title: 'desc' };
  }

  // Execute count and paginated query in parallel
  const [categories, totalCount, rawProducts] = await Promise.all([
    categoriesPromise,
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: includeRelations,
      orderBy,
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    }),
  ]);

  let products = rawProducts;

  // If price sorting requested, sort in-place for the retrieved batch or paginate
  if (currentSort === 'price-asc') {
    products = [...rawProducts].sort((a, b) => (a.variants[0]?.price || 0) - (b.variants[0]?.price || 0));
  } else if (currentSort === 'price-desc') {
    products = [...rawProducts].sort((a, b) => (b.variants[0]?.price || 0) - (a.variants[0]?.price || 0));
  }

  const totalPages = Math.ceil(totalCount / pageSize);

  // Helper to build URL with query params
  const buildUrl = (overrides: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    if (currentCategory) p.set('category', currentCategory);
    if (currentSearch) p.set('search', currentSearch);
    if (currentSort && currentSort !== 'newest') p.set('sort', currentSort);
    if (minPrice !== undefined) p.set('minPrice', String(minPrice));
    if (maxPrice !== undefined) p.set('maxPrice', String(maxPrice));
    if (inStockOnly) p.set('inStock', 'true');
    if (currentPage > 1) p.set('page', String(currentPage));

    Object.entries(overrides).forEach(([key, val]) => {
      if (val === undefined || val === '') {
        p.delete(key);
      } else {
        p.set(key, String(val));
      }
    });

    const str = p.toString();
    return str ? `/catalog?${str}` : '/catalog';
  };

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-8 sm:py-12 text-[#1A1613]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Gallery Catalog Header */}
        <div className="space-y-2 border-b border-[#D9CDB8] pb-6">
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Nathdwara Haveli Collections
          </span>
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4">
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1A1613]">
              {currentCategory
                ? categories.find((c) => c.slug === currentCategory)?.name || 'Artworks Collection'
                : currentSearch
                ? `Search: "${currentSearch}"`
                : 'All Masterpiece Paintings'}
            </h1>
            <span className="text-xs text-[#8A8175] font-mono">
              Showing {products.length} of {totalCount} authentic works
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#5C554C] max-w-2xl leading-relaxed">
            Traditional Pichwai, Krishna Shreenathji sanctum portraits, and gold foil miniature paintings created with natural stone pigments by ancestral artisan families of Nathdwara.
          </p>
        </div>

        {/* Filter & Series Tabs Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Category Series Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <Link
              href={buildUrl({ category: undefined, page: 1 })}
              className={`px-3.5 py-2 rounded-xs border transition-all whitespace-nowrap ${
                !currentCategory
                  ? 'bg-[#1A1613] text-white border-[#1A1613] font-semibold'
                  : 'bg-white text-[#5C554C] border-[#D9CDB8] hover:border-[#B58A3C]'
              }`}
            >
              All Art
            </Link>
            {categories.map((c) => {
              const isSelected = currentCategory === c.slug;
              return (
                <Link
                  key={c.id}
                  href={buildUrl({ category: c.slug, page: 1 })}
                  className={`px-3.5 py-2 rounded-xs border transition-all whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#1A1613] text-white border-[#1A1613] font-semibold'
                      : 'bg-white text-[#5C554C] border-[#D9CDB8] hover:border-[#B58A3C]'
                  }`}
                >
                  {c.name}
                </Link>
              );
            })}
          </div>

          {/* Quick Filter & Sort Controls */}
          <div className="flex items-center gap-3 self-end md:self-auto text-xs">
            {/* In-Stock Filter Toggle */}
            <Link
              href={buildUrl({ inStock: inStockOnly ? undefined : 'true', page: 1 })}
              className={`px-3 py-2 rounded-xs border transition-colors flex items-center gap-1.5 ${
                inStockOnly
                  ? 'bg-[#4F6B57]/15 border-[#4F6B57] text-[#4F6B57] font-semibold'
                  : 'bg-white border-[#D9CDB8] text-[#5C554C] hover:border-[#1A1613]'
              }`}
            >
              <span>In Stock Only</span>
            </Link>

            {/* Sort Selector */}
            <CatalogSortSelect
              currentSort={currentSort}
              buildSortUrl={(newSort) => buildUrl({ sort: newSort, page: 1 })}
            />
          </div>
        </div>

        {/* Active Filters Badges */}
        {(currentSearch || inStockOnly || currentCategory) && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="text-[#8A8175]">Active Filters:</span>
            {currentCategory && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EDE6DA] text-[#1A1613] rounded-xs">
                Category: {categories.find((c) => c.slug === currentCategory)?.name || currentCategory}
                <Link href={buildUrl({ category: undefined, page: 1 })}>
                  <X className="w-3 h-3 hover:text-[#A63A2B]" />
                </Link>
              </span>
            )}
            {currentSearch && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EDE6DA] text-[#1A1613] rounded-xs">
                Search: &ldquo;{currentSearch}&rdquo;
                <Link href={buildUrl({ search: undefined, page: 1 })}>
                  <X className="w-3 h-3 hover:text-[#A63A2B]" />
                </Link>
              </span>
            )}
            {inStockOnly && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#EDE6DA] text-[#1A1613] rounded-xs">
                In Stock Only
                <Link href={buildUrl({ inStock: undefined, page: 1 })}>
                  <X className="w-3 h-3 hover:text-[#A63A2B]" />
                </Link>
              </span>
            )}
            <Link
              href="/catalog"
              className="text-[#B58A3C] hover:underline text-[11px] ml-1"
            >
              Reset All
            </Link>
          </div>
        )}

        {/* Products Grid */}
        {products.length === 0 ? (
          <div className="py-20 text-center bg-white border border-[#D9CDB8] rounded-md p-8 space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#EDE6DA] border border-[#D9CDB8] flex items-center justify-center mx-auto text-[#B58A3C]">
              <Sparkles className="w-8 h-8" />
            </div>
            <h3 className="font-serif text-xl font-semibold text-[#1A1613]">
              No Artwork Matches Current Criteria
            </h3>
            <p className="text-xs text-[#5C554C] max-w-md mx-auto leading-relaxed">
              We could not find paintings matching your active filter combination. Clear your filters or request a bespoke commission directly from our artists.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <Link href="/catalog" className="btn-secondary text-xs py-2 px-5">
                Clear Filters
              </Link>
              <Link href="/custom-order" className="btn-primary text-xs py-2 px-5">
                Commission Custom Artwork
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {products.map((product) => {
              const defaultVar = product.variants.find((v) => v.isDefault) || product.variants[0];
              const primaryImg = product.images[0]?.url || '/placeholder-artwork.svg';
              const secondaryImg = product.images[1]?.url || null;
              const totalStock = product.variants.reduce((acc, v) => acc + v.stock, 0);

              return (
                <ProductCard
                  key={product.id}
                  id={product.id}
                  title={product.title}
                  slug={product.slug}
                  medium={product.medium}
                  categoryName={product.category.name}
                  price={defaultVar?.price ?? 0}
                  mrp={defaultVar?.mrp}
                  image={primaryImg}
                  secondaryImage={secondaryImg}
                  stock={totalStock}
                />
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="pt-8 border-t border-[#D9CDB8] flex items-center justify-between">
            <span className="text-xs text-[#8A8175] font-mono">
              Page {currentPage} of {totalPages}
            </span>

            <div className="flex items-center gap-1.5">
              {currentPage > 1 && (
                <Link
                  href={buildUrl({ page: currentPage - 1 })}
                  className="btn-secondary text-xs p-2 flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Previous</span>
                </Link>
              )}

              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
                const isCurrent = p === currentPage;
                return (
                  <Link
                    key={p}
                    href={buildUrl({ page: p })}
                    className={`w-8 h-8 rounded-xs text-xs font-mono font-medium flex items-center justify-center transition-colors ${
                      isCurrent
                        ? 'bg-[#1A1613] text-white font-bold'
                        : 'bg-white border border-[#D9CDB8] text-[#5C554C] hover:border-[#1A1613]'
                    }`}
                  >
                    {p}
                  </Link>
                );
              })}

              {currentPage < totalPages && (
                <Link
                  href={buildUrl({ page: currentPage + 1 })}
                  className="btn-secondary text-xs p-2 flex items-center gap-1"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

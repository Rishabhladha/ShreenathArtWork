import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import prisma from '@/lib/prisma';
import { withEdgeCache } from '@/lib/cache/edge-cache';
import { ProductCard } from '@/components/shop/ProductCard';
import { CatalogFilterControls } from '@/components/shop/CatalogFilterControls';
import { PRICE_PRESETS, SORT_OPTIONS } from '@/lib/catalog-constants';
import {
  SlidersHorizontal,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  X,
  Search,
  Check,
} from 'lucide-react';
import { Prisma } from '@/lib/db-types';
import { PATHS } from '@/lib/paths';

export const metadata: Metadata = {
  title: 'Artworks Catalog',
  description:
    'Browse authentic hand-painted Pichwai paintings, Shreenathji sanctum portraits, festival compositions, and miniature art from Nathdwara.',
};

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

function formatPriceRangeLabel(minPrice?: number, maxPrice?: number): string {
  if (minPrice !== undefined && maxPrice !== undefined) {
    return `₹${Math.round(minPrice / 100).toLocaleString('en-IN')} – ₹${Math.round(maxPrice / 100).toLocaleString('en-IN')}`;
  }
  if (maxPrice !== undefined) {
    return `Under ₹${Math.round(maxPrice / 100).toLocaleString('en-IN')}`;
  }
  if (minPrice !== undefined) {
    return `Above ₹${Math.round(minPrice / 100).toLocaleString('en-IN')}`;
  }
  return '';
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const params = await searchParams;
  const currentCategory = params.category || '';
  const currentSearch = params.search || '';
  const currentSort = params.sort || 'newest';

  const parsedPage = Number.parseInt(params.page || '1', 10);
  const currentPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const parsedMin = params.minPrice ? Number.parseInt(params.minPrice, 10) : NaN;
  const minPrice = Number.isFinite(parsedMin) && parsedMin >= 0 ? parsedMin : undefined;

  const parsedMax = params.maxPrice ? Number.parseInt(params.maxPrice, 10) : NaN;
  const maxPrice = Number.isFinite(parsedMax) && parsedMax >= 0 ? parsedMax : undefined;

  const inStockOnly = params.inStock === 'true';

  const pageSize = 9;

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

  const catalogCacheKey = `catalog:${currentCategory}:${currentSearch}:${currentSort}:${currentPage}:${minPrice ?? ''}:${maxPrice ?? ''}:${inStockOnly}`;

  const selectFields = {
    id: true,
    title: true,
    slug: true,
    defaultPrice: true,
    category: { select: { name: true } },
    images: { orderBy: { displayOrder: 'asc' as const }, take: 1, select: { url: true } },
    variants: {
      orderBy: { price: 'asc' as const },
      select: { price: true, mrp: true, stock: true, isDefault: true },
    },
  };

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    currentSort === 'price-asc'
      ? [{ defaultPrice: 'asc' }, { createdAt: 'desc' }]
      : currentSort === 'price-desc'
        ? [{ defaultPrice: 'desc' }, { createdAt: 'desc' }]
        : currentSort === 'oldest'
          ? [{ createdAt: 'asc' }]
          : [{ createdAt: 'desc' }];

  const [totalCount, products, categories] = await withEdgeCache(catalogCacheKey, 60, () =>
    Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        select: selectFields,
        orderBy,
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      }),
      prisma.category.findMany({
        orderBy: { displayOrder: 'asc' },
        select: { id: true, name: true, slug: true },
      }),
    ])
  );

  const totalPages = Math.ceil(totalCount / pageSize);
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalCount);

  const hasPriceFilter = minPrice !== undefined || maxPrice !== undefined;
  const hasAnyFilter = Boolean(currentCategory || currentSearch || inStockOnly || hasPriceFilter);

  const createFilterUrl = (overrides: Record<string, string | undefined>) => {
    return PATHS.catalog({
      category: currentCategory || undefined,
      search: currentSearch || undefined,
      sort: currentSort,
      page: '1',
      minPrice: minPrice !== undefined ? String(minPrice) : undefined,
      maxPrice: maxPrice !== undefined ? String(maxPrice) : undefined,
      inStock: inStockOnly ? 'true' : undefined,
      ...overrides,
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Page Title & Active Filter Summary */}
      <div className="border-b border-slate-200 pb-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {currentCategory
              ? categories.find((c) => c.slug === currentCategory)?.name || 'Paintings'
              : 'All Paintings'}
          </h1>

          <p className="text-xs text-slate-500 shrink-0 lining-nums tabular-nums">
            Showing <span className="font-semibold text-slate-900">{startItem}–{endItem}</span> of{' '}
            <span className="font-semibold text-slate-900">{totalCount}</span>
          </p>
        </div>

        {/* Mobile Horizontal Category Pill Rail */}
        <nav
          aria-label="Quick collections"
          className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          <Link
            href={createFilterUrl({ category: undefined })}
            aria-current={!currentCategory ? 'page' : undefined}
            className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs border inline-flex items-center transition-colors focus-ring ${
              !currentCategory
                ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
            }`}
          >
            All Paintings
          </Link>
          {categories.map((cat) => {
            const isActive = currentCategory === cat.slug;
            return (
              <Link
                key={cat.id}
                href={createFilterUrl({ category: cat.slug })}
                aria-current={isActive ? 'page' : undefined}
                className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs border inline-flex items-center transition-colors focus-ring ${
                  isActive
                    ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                }`}
              >
                {cat.name}
              </Link>
            );
          })}
        </nav>

        {/* Active Filters Chips */}
        {hasAnyFilter && (
          <div className="flex flex-wrap items-center gap-2">
            {currentCategory && (
              <Link
                href={createFilterUrl({ category: undefined })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-700 font-medium hover:bg-blue-100 transition-colors min-h-[36px] focus-ring"
              >
                <span>{categories.find((c) => c.slug === currentCategory)?.name || currentCategory}</span>
                <X className="w-3.5 h-3.5" />
              </Link>
            )}
            {currentSearch && (
              <Link
                href={createFilterUrl({ search: undefined })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-700 font-medium hover:bg-blue-100 transition-colors min-h-[36px] focus-ring"
              >
                <span>Search: &ldquo;{currentSearch}&rdquo;</span>
                <X className="w-3.5 h-3.5" />
              </Link>
            )}
            {hasPriceFilter && (
              <Link
                href={createFilterUrl({ minPrice: undefined, maxPrice: undefined })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-700 font-medium hover:bg-blue-100 transition-colors min-h-[36px] focus-ring"
              >
                <span>{formatPriceRangeLabel(minPrice, maxPrice)}</span>
                <X className="w-3.5 h-3.5" />
              </Link>
            )}
            {inStockOnly && (
              <Link
                href={createFilterUrl({ inStock: undefined })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-md text-xs text-blue-700 font-medium hover:bg-blue-100 transition-colors min-h-[36px] focus-ring"
              >
                <span>In stock only</span>
                <X className="w-3.5 h-3.5" />
              </Link>
            )}
            <Link
              href={PATHS.catalog()}
              className="text-xs font-medium text-slate-600 hover:text-blue-600 px-2 min-h-[36px] inline-flex items-center focus-ring rounded-md"
            >
              Reset all
            </Link>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Sidebar Filters (Desktop) */}
        <aside className="hidden lg:block space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-6">
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3 text-slate-900">
              <SlidersHorizontal className="w-4 h-4 text-blue-600" />
              <p className="text-sm font-semibold">Filters</p>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Categories
              </p>
              <ul className="space-y-1 text-xs">
                <li>
                  <Link
                    href={createFilterUrl({ category: undefined })}
                    aria-current={!currentCategory ? 'page' : undefined}
                    className={`flex items-center justify-between py-2 px-3 rounded-md transition-colors min-h-[40px] focus-ring ${
                      !currentCategory
                        ? 'bg-blue-50 text-blue-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>All Paintings</span>
                    {!currentCategory && <Check className="w-3.5 h-3.5 text-blue-600" />}
                  </Link>
                </li>
                {categories.map((cat) => {
                  const isActive = currentCategory === cat.slug;
                  return (
                    <li key={cat.id}>
                      <Link
                        href={createFilterUrl({ category: cat.slug })}
                        aria-current={isActive ? 'page' : undefined}
                        className={`flex items-center justify-between py-2 px-3 rounded-md transition-colors min-h-[40px] focus-ring ${
                          isActive
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{cat.name}</span>
                        {isActive && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Price Range
              </p>
              <ul className="space-y-1 text-xs">
                {PRICE_PRESETS.map((preset) => {
                  const isActive = minPrice === preset.min && maxPrice === preset.max;
                  return (
                    <li key={preset.key}>
                      <Link
                        href={createFilterUrl({
                          minPrice: preset.min !== undefined ? String(preset.min) : undefined,
                          maxPrice: preset.max !== undefined ? String(preset.max) : undefined,
                        })}
                        aria-current={isActive ? 'true' : undefined}
                        className={`flex items-center justify-between py-2 px-3 rounded-md transition-colors min-h-[40px] focus-ring ${
                          isActive
                            ? 'bg-blue-50 text-blue-700 font-semibold'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span>{preset.label}</span>
                        {isActive && <Check className="w-3.5 h-3.5 text-blue-600" />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Availability
              </p>
              <Link
                href={createFilterUrl({ inStock: inStockOnly ? undefined : 'true' })}
                aria-current={inStockOnly ? 'true' : undefined}
                className={`flex items-center justify-between py-2 px-3 rounded-md text-xs transition-colors min-h-[40px] focus-ring ${
                  inStockOnly
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>In stock only</span>
                {inStockOnly && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </Link>
            </div>
          </div>
        </aside>

        {/* Catalog Main Content */}
        <div className="lg:col-span-3 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white border border-slate-200 rounded-lg text-xs">
            <div className="flex items-center gap-3">
              <CatalogFilterControls
                categories={categories}
                currentCategory={currentCategory}
                currentSearch={currentSearch}
                currentSort={currentSort}
                minPrice={minPrice}
                maxPrice={maxPrice}
                inStockOnly={inStockOnly}
              />
              <div className="hidden lg:flex items-center gap-2 text-slate-600 pl-1">
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" />
                <span className="font-medium">Sort:</span>
              </div>
            </div>

            <div className="hidden lg:flex flex-wrap items-center gap-1.5">
              {SORT_OPTIONS.map((s) => {
                const isActive = currentSort === s.key;
                return (
                  <Link
                    key={s.key}
                    href={createFilterUrl({ sort: s.key })}
                    aria-current={isActive ? 'true' : undefined}
                    className={`min-h-[38px] px-3 py-1.5 rounded-md border transition-colors flex items-center focus-ring ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    {s.label}
                  </Link>
                );
              })}
            </div>
          </div>

          {products.length === 0 ? (
            <div className="text-center py-14 px-6 bg-white border border-slate-200 rounded-lg space-y-4">
              <div className="w-11 h-11 mx-auto rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                <Search className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-semibold text-slate-900">
                  No paintings match your filters
                </p>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Try clearing filters or broadening your search. You can also request a custom painting.
                </p>
              </div>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link href={PATHS.catalog()} className="btn-primary text-xs py-2.5 px-5 min-h-[44px]">
                  Reset All Filters
                </Link>
                <Link href={PATHS.customOrder} className="btn-secondary text-xs py-2.5 px-5 min-h-[44px]">
                  Request Custom Work
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {products.map((p) => {
                const defaultVariant = p.variants.find((v) => v.isDefault) || p.variants[0];
                const lowestPrice = p.variants[0]?.price ?? defaultVariant?.price ?? p.defaultPrice ?? 0;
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
                    price={hasPriceRange ? lowestPrice : (defaultVariant?.price ?? p.defaultPrice ?? 0)}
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

          {totalPages > 1 && (
            <nav
              aria-label="Catalog pagination"
              className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
            >
              {currentPage > 1 ? (
                <Link
                  href={createFilterUrl({ page: String(currentPage - 1) })}
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 hover:border-blue-500 rounded-md transition-colors min-h-[44px] focus-ring"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-100 text-slate-400 rounded-md min-h-[44px] select-none"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </span>
              )}

              <div className="flex items-center gap-1 lining-nums tabular-nums">
                {Array.from({ length: totalPages }, (_, idx) => idx + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - currentPage) <= 1
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev !== undefined && p - prev > 1;
                    const isCurrent = p === currentPage;
                    return (
                      <React.Fragment key={p}>
                        {showEllipsis && (
                          <span className="px-1.5 text-slate-400 select-none" aria-hidden="true">
                            &hellip;
                          </span>
                        )}
                        <Link
                          href={createFilterUrl({ page: String(p) })}
                          aria-current={isCurrent ? 'page' : undefined}
                          aria-label={`Page ${p}`}
                          className={`min-h-[40px] min-w-[40px] px-2.5 rounded-md border inline-flex items-center justify-center transition-colors focus-ring ${
                            isCurrent
                              ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-blue-400'
                          }`}
                        >
                          {p}
                        </Link>
                      </React.Fragment>
                    );
                  })}
              </div>

              {currentPage < totalPages ? (
                <Link
                  href={createFilterUrl({ page: String(currentPage + 1) })}
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-200 bg-white text-slate-900 hover:bg-slate-50 hover:border-blue-500 rounded-md transition-colors min-h-[44px] focus-ring"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </Link>
              ) : (
                <span
                  aria-disabled="true"
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-slate-100 text-slate-400 rounded-md min-h-[44px] select-none"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { Prisma, ProductStatus } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Plus, Search, Filter, Edit, Eye } from 'lucide-react';

interface ProductsPageProps {
  searchParams: Promise<{
    search?: string;
    category?: string;
    status?: string;
  }>;
}

export default async function AdminProductsPage({ searchParams }: ProductsPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { search, category, status } = await searchParams;

  const where: Prisma.ProductWhereInput = {};
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { tags: { contains: search, mode: 'insensitive' } },
      { medium: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (category) {
    where.category = { slug: category };
  }
  if (status && Object.values(ProductStatus).includes(status as ProductStatus)) {
    where.status = status as ProductStatus;
  }

  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        title: true,
        slug: true,
        medium: true,
        status: true,
        category: { select: { name: true } },
        images: { orderBy: { displayOrder: 'asc' }, take: 1, select: { url: true } },
        variants: { orderBy: { price: 'asc' }, select: { price: true, stock: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.category.findMany({
      orderBy: { displayOrder: 'asc' },
      select: { id: true, name: true, slug: true },
    }),
  ]);

  return (
    <div className="space-y-6 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-neutral-800 pb-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-neutral-100 lining-nums tabular-nums">
          Paintings Catalog ({products.length})
        </h1>
        <div>
          <Link
            href={PATHS.admin.productNew}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Painting</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-neutral-900 p-4 border border-slate-200 dark:border-neutral-800 rounded-lg flex flex-col lg:flex-row lg:items-center gap-3">
        <search className="flex-1">
          <form className="flex gap-2" method="GET" action={PATHS.admin.products}>
            <div className="relative flex-1">
              <label htmlFor="products-search" className="sr-only">
                Search paintings by title or medium
              </label>
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="products-search"
                type="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search by painting title or medium..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 text-xs bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 rounded-md focus:border-blue-600 dark:focus:border-blue-500 focus-ring text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500"
              />
            </div>
            {category && <input type="hidden" name="category" value={category} />}
            {status && <input type="hidden" name="status" value={status} />}
            <button type="submit" className="btn-secondary text-xs py-2 px-4 shrink-0">
              Search
            </button>
          </form>
        </search>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-neutral-500 shrink-0" />
          <div className="flex flex-wrap gap-1.5 text-xs">
            {categories.map((c) => {
              const active = category === c.slug;
              return (
                <Link
                  key={c.id}
                  href={`${PATHS.admin.products}?category=${encodeURIComponent(c.slug)}${search ? `&search=${encodeURIComponent(search)}` : ''}${status ? `&status=${encodeURIComponent(status)}` : ''}`}
                  aria-current={active ? 'page' : undefined}
                  className={`min-h-[40px] inline-flex items-center px-3 py-1.5 rounded-md border transition-colors focus-ring ${
                    active
                      ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                      : 'bg-white dark:bg-neutral-800 text-slate-700 dark:text-neutral-300 border-slate-200 dark:border-neutral-700 hover:bg-slate-50 dark:hover:bg-neutral-700 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {c.name}
                </Link>
              );
            })}
            {(category || search) && (
              <Link
                href={PATHS.admin.products}
                className="min-h-[40px] inline-flex items-center px-2.5 py-1.5 text-red-600 dark:text-red-400 hover:underline font-medium"
              >
                Clear
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-label="Paintings catalog table"
          className="overflow-x-auto focus-ring"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-neutral-800/70 border-b border-slate-200 dark:border-neutral-800 text-slate-700 dark:text-neutral-300 font-semibold">
                <th scope="col" className="py-3 px-3">Artwork</th>
                <th scope="col" className="py-3 px-3">Category</th>
                <th scope="col" className="py-3 px-3">Variants</th>
                <th scope="col" className="py-3 px-3">Price Range</th>
                <th scope="col" className="py-3 px-3">Total Stock</th>
                <th scope="col" className="py-3 px-3">Status</th>
                <th scope="col" className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-neutral-800">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 dark:text-neutral-400">
                    No paintings found matching the criteria.
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
                  const minPrice = p.variants[0]?.price || 0;
                  const maxPrice = p.variants[p.variants.length - 1]?.price || minPrice;
                  const primaryImage = p.images[0]?.url || '/placeholder-artwork.svg';

                  return (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-12 bg-slate-50 dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 rounded-md overflow-hidden shrink-0">
                            <Image
                              src={primaryImage}
                              alt={p.title}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-neutral-100 truncate max-w-xs">
                              {p.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate max-w-xs">
                              {p.medium}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-neutral-300 whitespace-nowrap">
                        {p.category.name}
                      </td>
                      <td className="py-3 px-3 font-mono text-slate-600 dark:text-neutral-300">
                        {p.variants.length}
                      </td>
                      <td className="py-3 px-3 text-slate-900 dark:text-neutral-100 font-medium whitespace-nowrap">
                        {minPrice === maxPrice
                          ? formatPrice(minPrice)
                          : `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            totalStock === 0
                              ? 'text-red-600 dark:text-red-400'
                              : totalStock <= 2
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {totalStock} units
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[10px] uppercase font-mono font-semibold rounded-md border ${
                            p.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60'
                              : p.status === 'DRAFT'
                              ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60'
                              : 'bg-white text-slate-500 border-slate-200 dark:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            href={PATHS.product(p.slug)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-500 dark:text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 rounded-md transition-colors focus-ring"
                            title="View on storefront"
                            aria-label={`View ${p.title} on storefront`}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                          <Link
                            href={PATHS.admin.productEdit(p.id)}
                            className="btn-secondary !min-h-[36px] text-xs py-1.5 px-3 flex items-center gap-1"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Edit</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

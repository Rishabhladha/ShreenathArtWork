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
      include: {
        category: true,
        images: { orderBy: { displayOrder: 'asc' }, take: 1 },
        variants: { orderBy: { price: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.category.findMany({
      orderBy: { displayOrder: 'asc' },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--edge)] pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[var(--ink-dark)]">
            Paintings Catalog ({products.length})
          </h1>
          <p className="text-xs text-[var(--ink-soft)] mt-0.5">
            Manage artworks, size and frame variants, stock levels, and photographs.
          </p>
        </div>
        <div>
          <Link
            href={PATHS.admin.productNew}
            className="btn btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[var(--gold)]" />
            <span>Add New Painting</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <form className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              name="search"
              defaultValue={search || ''}
              placeholder="Search by painting title, medium, or tags..."
              className="field-input pl-8 py-1.5 text-xs"
            />
          </div>
          <button type="submit" className="btn btn-ghost text-xs py-1.5 px-3">
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[var(--ink-muted)]" />
          <div className="flex gap-2 text-xs">
            {categories.slice(0, 4).map((c) => (
              <Link
                key={c.id}
                href={`?category=${c.slug}`}
                className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                  category === c.slug
                    ? 'bg-[#0B132B] dark:bg-[#E5C158] text-white dark:text-[#0B132B] border-[#0B132B] dark:border-[#E5C158] shadow-xs'
                    : 'bg-[var(--surface)] text-[var(--ink-soft)] border-[var(--edge)] hover:bg-[var(--surface-2)] hover:text-[var(--ink-dark)]'
                }`}
              >
                {c.name}
              </Link>
            ))}
            {category && (
              <Link
                href="/admin/products"
                className="px-2 py-1 text-rose-500 hover:underline font-medium"
              >
                Clear
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Products Table with Visible Row & Column Gridlines */}
      <div className="ledger-table-container">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Artwork</th>
              <th>Category</th>
              <th>Variants</th>
              <th>Price Range</th>
              <th>Total Stock</th>
              <th>Status</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-[var(--ink-muted)]">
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
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-12 bg-[var(--surface-2)] border border-[var(--edge)] rounded-xs overflow-hidden shrink-0">
                          <Image
                            src={primaryImage}
                            alt={p.title}
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif font-semibold text-[var(--ink-dark)] truncate max-w-xs">
                            {p.title}
                          </p>
                          <p className="text-[11px] text-[var(--ink-muted)] truncate max-w-xs">
                            {p.medium}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="text-[var(--ink-mid)] font-medium">
                      {p.category.name}
                    </td>
                    <td className="font-mono text-[var(--ink-soft)] font-mono-data">
                      {p.variants.length}
                    </td>
                    <td className="text-[var(--ink-dark)] font-medium font-mono-data">
                      {minPrice === maxPrice
                        ? formatPrice(minPrice)
                        : `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`}
                    </td>
                    <td>
                      <span
                        className={`font-semibold font-mono-data ${
                          totalStock === 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : totalStock <= 2
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {totalStock} units
                      </span>
                    </td>
                    <td>
                      <span
                        className={`stamp-badge ${
                          p.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                            : p.status === 'DRAFT'
                            ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                            : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={PATHS.product(p.slug)}
                          target="_blank"
                          className="p-1 text-[var(--ink-muted)] hover:text-[var(--ink-dark)] transition-colors"
                          title="View on site"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={PATHS.admin.productEdit(p.id)}
                          className="btn btn-ghost text-xs py-1 px-2.5 flex items-center gap-1"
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
  );
}

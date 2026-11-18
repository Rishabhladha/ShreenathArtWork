import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import prisma from '@/lib/prisma';
import { Prisma, ProductStatus } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { StatCard } from '@/components/admin/StatCard';
import {
  Plus,
  Search,
  Edit,
  Eye,
  Package,
  Layers,
  Warehouse,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  ArrowUpDown,
} from 'lucide-react';

interface ProductsPageProps {
  searchParams: Promise<{
    search?: string;
    category?: string;
    status?: string;
    stock?: string;
  }>;
}

export default async function AdminProductsPage({ searchParams }: ProductsPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { search, category, status, stock } = await searchParams;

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
  if (stock === 'LOW') {
    where.variants = { some: { stock: { lte: 2, gt: 0 } } };
  } else if (stock === 'OUT') {
    where.variants = { every: { stock: 0 } };
  }

  const [
    products,
    categories,
    totalProductsCount,
    activeProductsCount,
    lowStockCount,
    totalVariantsCount,
  ] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        category: true,
        images: { orderBy: { displayOrder: 'asc' }, take: 1 },
        variants: { orderBy: { price: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.category.findMany({
      orderBy: { displayOrder: 'asc' },
    }),
    prisma.product.count(),
    prisma.product.count({ where: { status: 'ACTIVE' } }),
    prisma.productVariant.count({ where: { stock: { lte: 2 } } }),
    prisma.productVariant.count(),
  ]);

  return (
    <div className="space-y-6 max-w-[1400px] mx-auto">
      {/* ── Metric Cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Catalog Artworks"
          value={totalProductsCount}
          sublabel="Artworks registered"
          icon={Package}
          accent="#0F172A"
        />
        <StatCard
          label="Live on Storefront"
          value={activeProductsCount}
          sublabel="Active for collectors"
          icon={Layers}
          accent="#059669"
        />
        <StatCard
          label="Low Stock Reserves"
          value={lowStockCount}
          sublabel="<= 2 items remaining"
          icon={AlertTriangle}
          accent="#D97706"
          href="/admin/inventory"
        />
        <StatCard
          label="Framed Size Options"
          value={totalVariantsCount}
          sublabel="Standard, Grand, Temple sizes"
          icon={Warehouse}
          accent="#2563EB"
        />
      </div>

      {/* ── Filters & Search Header ──────────────────────────────────────── */}
      <div className="card p-4 space-y-3">
        <form method="GET" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            {/* Search Input */}
            <div className="relative flex-1" style={{ minWidth: '240px', maxWidth: '360px' }}>
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400"
              />
              <input
                type="search"
                name="search"
                defaultValue={search || ''}
                placeholder="Search by title, medium, tags..."
                className="field-input text-xs"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            {/* Category Dropdown */}
            <select
              name="category"
              defaultValue={category || ''}
              className="field-input text-xs"
              style={{ width: 'auto', minWidth: '150px' }}
            >
              <option value="">All Categories & Series</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>

            {/* Status Dropdown */}
            <select
              name="status"
              defaultValue={status || ''}
              className="field-input text-xs"
              style={{ width: 'auto', minWidth: '130px' }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active (Live)</option>
              <option value="DRAFT">Draft (Unlisted)</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            {/* Stock Health Dropdown */}
            <select
              name="stock"
              defaultValue={stock || ''}
              className="field-input text-xs"
              style={{ width: 'auto', minWidth: '130px' }}
            >
              <option value="">All Stock Levels</option>
              <option value="LOW">Low Stock (&lt;= 2)</option>
              <option value="OUT">Out of Stock</option>
            </select>

            <button type="submit" className="btn btn-ghost text-xs">
              Apply Filters
            </button>
          </div>

          <Link
            href={PATHS.admin.productNew}
            className="btn btn-primary text-xs shadow-xs gap-1.5"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>Add Artwork</span>
          </Link>
        </form>
      </div>

      {/* ── Catalog Table ────────────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200/80 bg-slate-50/60 flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium">
            Showing {products.length} artwork listing{products.length !== 1 ? 's' : ''}
          </span>
          <span className="font-mono text-[11px]">Sorted by newest additions</span>
        </div>

        <div className="overflow-x-auto">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Artwork</th>
                <th>Category</th>
                <th className="text-right">Price Range</th>
                <th>Available Sizes & Frames</th>
                <th className="text-center">Stock on Hand</th>
                <th className="text-center">Visibility</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-sm italic text-slate-400">
                    No artworks found matching the specified filters.
                  </td>
                </tr>
              ) : (
                products.map((prod) => {
                  const minPrice = prod.variants[0]?.price ?? 0;
                  const maxPrice = prod.variants[prod.variants.length - 1]?.price ?? minPrice;
                  const totalStock = prod.variants.reduce((sum, v) => sum + v.stock, 0);
                  const firstImg = prod.images[0]?.url;

                  return (
                    <tr key={prod.id}>
                      {/* Thumbnail & Title */}
                      <td>
                        <div className="flex items-center gap-3">
                          {firstImg ? (
                            <div className="relative w-10 h-12 rounded-md overflow-hidden shrink-0 border border-slate-200 bg-slate-100 shadow-2xs">
                              <Image
                                src={firstImg}
                                alt={prod.title}
                                fill
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="w-10 h-12 rounded-md flex items-center justify-center shrink-0 text-[10px] font-mono bg-slate-100 text-slate-400 border border-slate-200">
                              No Pic
                            </div>
                          )}
                          <div>
                            <Link
                              href={PATHS.admin.productEdit(prod.id)}
                              className="font-semibold text-xs text-slate-900 hover:text-blue-600 block leading-tight"
                            >
                              {prod.title}
                            </Link>
                            <span className="text-[11px] text-slate-400 block mt-0.5 font-mono">
                              {prod.medium || 'Nathdwara Stone Pigment'}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td>
                        <span className="stamp-badge text-[10px] py-0.5 px-2 bg-slate-100 text-slate-700 border-slate-200">
                          {prod.category?.name || 'Uncategorized'}
                        </span>
                      </td>

                      {/* Price Range */}
                      <td className="text-right">
                        <span className="font-mono font-bold text-xs text-slate-900">
                          {minPrice === maxPrice
                            ? formatPrice(minPrice)
                            : `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`}
                        </span>
                      </td>

                      {/* Variants & Sizes */}
                      <td>
                        <div className="flex items-center gap-1 flex-wrap max-w-[220px]">
                          {prod.variants.slice(0, 3).map((v) => (
                            <span
                              key={v.id}
                              className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200"
                            >
                              {v.size}
                            </span>
                          ))}
                          {prod.variants.length > 3 && (
                            <span className="text-[10px] font-mono text-slate-400">
                              +{prod.variants.length - 3} more
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Total Stock */}
                      <td className="text-center">
                        <span
                          className={`font-mono font-bold text-xs px-2.5 py-0.5 rounded inline-block border ${
                            totalStock === 0
                              ? 'bg-rose-50 text-rose-700 border-rose-200'
                              : totalStock <= 2
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          }`}
                        >
                          {totalStock === 0 ? 'Out of Stock' : `${totalStock} in stock`}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="text-center">
                        <StatusBadge status={prod.status} />
                      </td>

                      {/* Actions */}
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={PATHS.product(prod.slug)}
                            target="_blank"
                            className="btn btn-ghost text-xs p-1.5"
                            title="View on storefront"
                          >
                            <Eye size={12} />
                          </Link>
                          <Link
                            href={PATHS.admin.productEdit(prod.id)}
                            className="btn btn-ghost text-xs py-1 px-2.5 gap-1"
                          >
                            <Edit size={11} />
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

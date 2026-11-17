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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
            Paintings Catalog ({products.length})
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage artworks, size and frame variants, stock levels, and photographs.
          </p>
        </div>
        <div>
          <Link
            href={PATHS.admin.productNew}
            className="admin-btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Add New Painting</span>
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="admin-card p-4 flex flex-col sm:flex-row gap-3">
        <form className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              name="search"
              defaultValue={search || ''}
              placeholder="Search by painting title, medium, or tags..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>
          <button type="submit" className="admin-btn-secondary text-xs py-1.5 px-3">
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <div className="flex gap-2 text-xs">
            {categories.slice(0, 4).map((c) => (
              <Link
                key={c.id}
                href={`?category=${c.slug}`}
                className={`px-2.5 py-1 rounded-md border font-medium transition-colors ${
                  category === c.slug
                    ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-xs'
                    : 'bg-white text-slate-600 border-[#E2E8F0] hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                {c.name}
              </Link>
            ))}
            {category && (
              <Link
                href="/admin/products"
                className="px-2 py-1 text-rose-600 hover:underline font-medium"
              >
                Clear
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Products Table */}
      <div className="admin-card overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
              <th className="py-2.5 px-3">Artwork</th>
              <th className="py-2.5 px-3">Category</th>
              <th className="py-2.5 px-3">Variants</th>
              <th className="py-2.5 px-3">Price Range</th>
              <th className="py-2.5 px-3">Total Stock</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {products.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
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
                  <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-3">
                        <div className="relative w-10 h-12 bg-slate-100 border border-[#E2E8F0] rounded-sm overflow-hidden shrink-0">
                          <Image
                            src={primaryImage}
                            alt={p.title}
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif font-semibold text-[#0F172A] truncate max-w-xs">
                            {p.title}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate max-w-xs">
                            {p.medium}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {p.category.name}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600">
                      {p.variants.length}
                    </td>
                    <td className="py-2.5 px-3 text-[#0F172A] font-medium font-mono">
                      {minPrice === maxPrice
                        ? formatPrice(minPrice)
                        : `${formatPrice(minPrice)} - ${formatPrice(maxPrice)}`}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-medium ${
                          totalStock === 0
                            ? 'text-rose-600'
                            : totalStock <= 2
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {totalStock} units
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] uppercase font-mono font-semibold rounded-xs border ${
                          p.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : p.status === 'DRAFT'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={PATHS.product(p.slug)}
                          target="_blank"
                          className="p-1 text-slate-400 hover:text-slate-900 transition-colors"
                          title="View on site"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={PATHS.admin.productEdit(p.id)}
                          className="admin-btn-secondary text-xs py-1 px-2.5 flex items-center gap-1"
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

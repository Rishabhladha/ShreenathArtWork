'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PATHS } from '@/lib/paths';
import { Plus, Trash2, Layers, AlertCircle } from 'lucide-react';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  displayOrder: number;
  _count: { products: number };
}

export function AdminCategoryManager({ initialCategories }: { initialCategories: CategoryItem[] }) {
  const router = useRouter();
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNameChange = (val: string) => {
    setName(val);
    const generated = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)+/g, '');
    setSlug(generated);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !slug.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(PATHS.api.admin.categories, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, slug, description, displayOrder }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to create category');
      }

      setCategories((prev) => [...prev, { ...data.category, _count: { products: 0 } }]);
      setName('');
      setSlug('');
      setDescription('');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error creating category');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete category "${name}"?`)) return;
    setError(null);

    try {
      const res = await fetch(`${PATHS.api.admin.categories}?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete category');
      }
      setCategories((prev) => prev.filter((c) => c.id !== id));
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error deleting category');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-3">
        <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg divide-y divide-slate-200 dark:divide-neutral-800">
          {categories.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-neutral-400 space-y-1.5">
              <Layers className="w-6 h-6 mx-auto text-blue-600 dark:text-blue-400" />
              <p className="font-medium text-slate-900 dark:text-neutral-100">No categories yet</p>
            </div>
          ) : (
            categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4 text-xs hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900 dark:text-neutral-100">{c.name}</span>
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400 font-mono">/catalog?category={c.slug}</span>
                  </div>
                  {c.description && <p className="text-slate-600 dark:text-neutral-300">{c.description}</p>}
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Order: {c.displayOrder} • {c._count.products} {c._count.products === 1 ? 'painting' : 'paintings'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(c.id, c.name)}
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-slate-400 dark:text-neutral-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors focus-ring shrink-0"
                  title="Delete category"
                  aria-label={`Delete category ${c.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="p-5 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg space-y-4 h-fit">
        <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
          Add Category
        </h2>

        {error && (
          <div
            role="alert"
            className="p-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-1.5"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <label htmlFor="category-name" className="block font-medium text-slate-700 dark:text-neutral-300">
              Category Name *
            </label>
            <input
              id="category-name"
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Pichwai"
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="category-slug" className="block font-medium text-slate-700 dark:text-neutral-300">
              URL Slug *
            </label>
            <input
              id="category-slug"
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="pichwai"
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 font-mono focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="category-description" className="block font-medium text-slate-700 dark:text-neutral-300">
              Description
            </label>
            <textarea
              id="category-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="category-order" className="block font-medium text-slate-700 dark:text-neutral-300">
              Display Order
            </label>
            <input
              id="category-order"
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary text-xs py-2.5 flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{loading ? 'Creating...' : 'Create Category'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

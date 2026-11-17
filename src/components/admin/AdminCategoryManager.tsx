'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, Layers, CheckCircle2, AlertCircle } from 'lucide-react';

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
      const res = await fetch('/api/admin/categories', {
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
      const res = await fetch(`/api/admin/categories?id=${id}`, {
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
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Categories List */}
      <div className="lg:col-span-2 space-y-3">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Existing Traditions
        </h2>

        <div className="admin-card divide-y divide-[#F1F5F9] overflow-hidden">
          {categories.map((c) => (
            <div key={c.id} className="p-4 flex items-center justify-between gap-4 text-xs hover:bg-[#F8FAFC] transition-colors">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-[#0F172A]">{c.name}</span>
                  <span className="text-[10px] text-slate-400 font-mono">/catalog?category={c.slug}</span>
                </div>
                {c.description && <p className="text-slate-600">{c.description}</p>}
                <p className="text-[11px] text-slate-400">
                  Order: {c.displayOrder} | {c._count.products} painting(s) cataloged
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(c.id, c.name)}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
                title="Delete category"
                aria-label={`Delete category ${c.name}`}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Add Category Form */}
      <div className="admin-card p-6 space-y-4">
        <h2 className="font-serif text-base font-semibold text-[#0F172A]">
          Add New Category
        </h2>

        {error && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="e.g. Pichwai"
              className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded-md bg-[#F8FAFC] text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">URL Slug *</label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="pichwai"
              className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded-md bg-[#F8FAFC] text-[#0F172A] font-mono focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief summary of this art form..."
              className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded-md bg-[#F8FAFC] text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-slate-600 font-medium">Display Order</label>
            <input
              type="number"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-[#E2E8F0] rounded-md bg-[#F8FAFC] text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full admin-btn-primary text-xs py-2 flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{loading ? 'Creating...' : 'Create Category'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}


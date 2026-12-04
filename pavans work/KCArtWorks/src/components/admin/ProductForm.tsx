'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Trash2, AlertCircle, CheckCircle2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { PATHS } from '@/lib/paths';
import { ProductImagesField, type ProductImageInput } from '@/components/admin/ProductImagesField';

interface VariantInput {
  id?: string;
  size: string;
  frame: string;
  priceRupees: number;
  mrpRupees?: number;
  sku: string;
  stock: number;
  isDefault: boolean;
}

interface InitialImage {
  id?: string;
  url: string;
  altText: string;
  displayOrder?: number;
  isPrimary?: boolean;
}

interface InitialVariant {
  id?: string;
  size: string;
  frame: string;
  price: number;
  mrp?: number | null;
  sku: string;
  stock: number;
  isDefault?: boolean;
}

export interface InitialProduct {
  id?: string;
  title: string;
  slug: string;
  description?: string | null;
  categoryId: string;
  medium?: string | null;
  dimensions?: string | null;
  careInstructions?: string | null;
  tags?: string | null;
  featured?: boolean;
  status?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  images?: InitialImage[];
  variants?: InitialVariant[];
}

interface ProductFormProps {
  initialProduct?: InitialProduct | null;
  categories: Array<{ id: string; name: string }>;
}

export function ProductForm({ initialProduct, categories }: ProductFormProps) {
  const router = useRouter();
  const isEditing = Boolean(initialProduct && initialProduct.id);

  const [title, setTitle] = useState(initialProduct?.title || '');
  const [slug, setSlug] = useState(initialProduct?.slug || '');
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [categoryId, setCategoryId] = useState(initialProduct?.categoryId || categories[0]?.id || '');
  const [medium, setMedium] = useState(initialProduct?.medium || 'Natural stone pigments on cotton cloth');
  const [dimensions, setDimensions] = useState(initialProduct?.dimensions || '24 x 36 inches');
  const [careInstructions, setCareInstructions] = useState(initialProduct?.careInstructions || '');
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);
  const [status, setStatus] = useState(initialProduct?.status || 'ACTIVE');
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seoDescription || '');

  const [images, setImages] = useState<ProductImageInput[]>(() =>
    initialProduct?.images?.length
      ? initialProduct.images.map((img: InitialImage, idx: number) => ({
          id: img.id,
          clientId: img.id || `init-${idx}`,
          url: img.url,
          altText: img.altText,
          displayOrder: img.displayOrder ?? idx,
          isPrimary: img.isPrimary ?? idx === 0,
        }))
      : [
          {
            clientId: 'placeholder-0',
            url: '/placeholder-artwork.svg',
            altText: '',
            displayOrder: 0,
            isPrimary: true,
          },
        ]
  );

  const [variants, setVariants] = useState<VariantInput[]>(() =>
    initialProduct?.variants?.map((v: InitialVariant) => ({
      id: v.id,
      size: v.size,
      frame: v.frame,
      priceRupees: Math.round(v.price / 100),
      mrpRupees: v.mrp ? Math.round(v.mrp / 100) : undefined,
      sku: v.sku,
      stock: v.stock,
      isDefault: Boolean(v.isDefault),
    })) || [
      {
        size: '24 x 36 in',
        frame: 'Unframed / Rolled',
        priceRupees: 18000,
        mrpRupees: 21000,
        sku: 'KCA-NEW-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        stock: 3,
        isDefault: true,
      },
    ]
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Auto generate slug from title if new
  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!isEditing) {
      const generated = val
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      setSlug(generated);
    }
  };

  const handleImageUploadSuccess = (msg: string | null) => {
    setSuccessMsg(msg);
    if (msg) {
      setTimeout(() => setSuccessMsg(null), 5000);
    }
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        size: '36 x 48 in',
        frame: 'Teak Wood Frame',
        priceRupees: 25000,
        sku: `KCA-VAR-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        stock: 2,
        isDefault: false,
      },
    ]);
  };

  const removeVariant = (index: number) => {
    if (variants.length <= 1) {
      setError('A painting must have at least one size/framing variant.');
      return;
    }
    setVariants((prev) => {
      const filtered = prev.filter((_, idx) => idx !== index);
      if (!filtered.some((v) => v.isDefault)) {
        filtered[0] = { ...filtered[0], isDefault: true };
      }
      return filtered;
    });
  };

  const setDefaultVariant = (index: number) => {
    setVariants((prev) =>
      prev.map((v, idx) => ({
        ...v,
        isDefault: idx === index,
      }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    // Pre-flight client validations
    if (!title.trim()) {
      setError('Please enter a painting title.');
      return;
    }
    if (!slug.trim()) {
      setError('Please provide a URL slug.');
      return;
    }
    if (!categoryId) {
      setError('Please select an artwork category.');
      return;
    }
    if (variants.length === 0) {
      setError('Please configure at least one size/framing variant.');
      return;
    }
    if (variants.some((v) => !v.sku || !v.sku.trim())) {
      setError('Every variant must have a valid SKU code.');
      return;
    }
    const skuSet = new Set<string>();
    for (const v of variants) {
      const s = v.sku.trim().toLowerCase();
      if (skuSet.has(s)) {
        setError(`Duplicate SKU "${v.sku}" found. Each variant SKU must be unique.`);
        return;
      }
      skuSet.add(s);
    }

    setSubmitting(true);

    try {
      const hasDefault = variants.some((v) => v.isDefault);
      const payload = {
        title,
        slug,
        description,
        categoryId,
        medium,
        dimensions,
        careInstructions,
        featured,
        status,
        seoTitle,
        seoDescription,
        images: images.map((img, idx) => ({
          url: img.url,
          altText: img.altText || `${title} photo ${idx + 1}`,
          displayOrder: idx,
          isPrimary: idx === 0,
        })),
        variants: variants.map((v, idx) => ({
          size: v.size,
          frame: v.frame,
          price: Math.round(v.priceRupees * 100),
          mrp: v.mrpRupees ? Math.round(v.mrpRupees * 100) : null,
          sku: v.sku,
          stock: parseInt(String(v.stock), 10),
          isDefault: hasDefault ? v.isDefault : idx === 0,
        })),
      };

      const url = isEditing && initialProduct?.id
        ? PATHS.api.admin.product(initialProduct.id)
        : PATHS.api.admin.products;
      const method = isEditing && initialProduct?.id ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save painting');
      }

      setSuccessMsg('Painting saved successfully.');
      setTimeout(() => {
        router.push(PATHS.admin.products);
        router.refresh();
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error saving product');
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!isEditing || !initialProduct?.id) return;
    if (!confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) return;

    try {
      const res = await fetch(PATHS.api.admin.product(initialProduct.id), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete');
      }
      router.push(PATHS.admin.products);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not delete product');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DEC99C] dark:border-neutral-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={PATHS.admin.products}
            aria-label="Back to paintings catalog"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#4A3E2D] dark:text-neutral-300 hover:text-[#231C10] dark:hover:text-white bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-700 hover:border-[#9E7205] dark:hover:border-[#B8860B] rounded-md transition-colors focus-ring shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100 tracking-tight">
            {isEditing && initialProduct ? `Edit: ${initialProduct.title}` : 'Add New Painting'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              className="btn-secondary text-xs py-2 px-3 !text-red-700 dark:!text-red-400 !border-red-200 dark:!border-red-900/60 hover:!bg-red-50 dark:hover:!bg-red-950/50"
            >
              Delete Painting
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="btn-primary text-xs py-2 px-4 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save Painting'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 rounded-md text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Details (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Painting Details
            </h2>

            <div className="space-y-1">
              <label htmlFor="product-title" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                Painting Title *
              </label>
              <input
                id="product-title"
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
                placeholder="e.g. Shreenathji Kamal Talai Pichwai"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="product-slug" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                URL Slug *
              </label>
              <input
                id="product-slug"
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100 font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label htmlFor="product-category" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                  Category *
                </label>
                <select
                  id="product-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="product-dimensions" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                  Dimensions *
                </label>
                <input
                  id="product-dimensions"
                  type="text"
                  required
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
                  placeholder="e.g. 24 x 36 inches / 60 x 90 cm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="product-medium" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                Medium and Materials *
              </label>
              <input
                id="product-medium"
                type="text"
                required
                value={medium}
                onChange={(e) => setMedium(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
                placeholder="e.g. Natural stone pigments on cotton cloth"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="product-description" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                Description and Iconography *
              </label>
              <textarea
                id="product-description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="product-care" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                Care & Preservation
              </label>
              <input
                id="product-care"
                type="text"
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
                placeholder="e.g. Keep away from moisture. Dust gently with dry cloth."
              />
            </div>
          </div>

          {/* Variants Table (Size, Frame, Price in INR, MRP, SKU, Stock) */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
                Size and Framing Variants ({variants.length})
              </h2>
              <button
                type="button"
                onClick={addVariant}
                className="btn-secondary !min-h-[40px] text-xs py-1.5 px-3 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Variant</span>
              </button>
            </div>

            <div className="space-y-3">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-[#F5EFE0] dark:bg-neutral-800/60 border border-[#DEC99C] dark:border-neutral-800 rounded-md grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end text-xs"
                >
                  <div className="space-y-1">
                    <label htmlFor={`variant-size-${idx}`} className="block text-[10px] font-medium text-[#7A694F] dark:text-neutral-400">
                      Size
                    </label>
                    <input
                      id={`variant-size-${idx}`}
                      type="text"
                      value={v.size}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].size = e.target.value;
                        setVariants(copy);
                      }}
                      className="w-full min-h-[36px] px-2 py-1 text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 focus-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={`variant-frame-${idx}`} className="block text-[10px] font-medium text-[#7A694F] dark:text-neutral-400">
                      Framing
                    </label>
                    <input
                      id={`variant-frame-${idx}`}
                      type="text"
                      value={v.frame}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].frame = e.target.value;
                        setVariants(copy);
                      }}
                      className="w-full min-h-[36px] px-2 py-1 text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 focus-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={`variant-price-${idx}`} className="block text-[10px] font-medium text-[#7A694F] dark:text-neutral-400">
                      Price (INR)
                    </label>
                    <input
                      id={`variant-price-${idx}`}
                      type="number"
                      value={v.priceRupees}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].priceRupees = parseInt(e.target.value || '0', 10);
                        setVariants(copy);
                      }}
                      className="w-full min-h-[36px] px-2 py-1 text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 focus-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={`variant-mrp-${idx}`} className="block text-[10px] font-medium text-[#7A694F] dark:text-neutral-400">
                      MRP (INR)
                    </label>
                    <input
                      id={`variant-mrp-${idx}`}
                      type="number"
                      value={v.mrpRupees || ''}
                      placeholder="Optional"
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].mrpRupees = e.target.value ? parseInt(e.target.value, 10) : undefined;
                        setVariants(copy);
                      }}
                      className="w-full min-h-[36px] px-2 py-1 text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 focus-ring"
                    />
                  </div>

                  <div className="space-y-1">
                    <label htmlFor={`variant-stock-${idx}`} className="block text-[10px] font-medium text-[#7A694F] dark:text-neutral-400">
                      Stock
                    </label>
                    <input
                      id={`variant-stock-${idx}`}
                      type="number"
                      value={v.stock}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].stock = parseInt(e.target.value || '0', 10);
                        setVariants(copy);
                      }}
                      className="w-full min-h-[36px] px-2 py-1 text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 focus-ring"
                    />
                  </div>

                  <div className="flex items-end justify-between gap-1.5 pt-2 sm:pt-0">
                    <div className="space-y-1 min-w-0 flex-1">
                      <label htmlFor={`variant-sku-${idx}`} className="block text-[10px] font-medium text-[#7A694F] dark:text-neutral-400">
                        SKU
                      </label>
                      <input
                        id={`variant-sku-${idx}`}
                        type="text"
                        value={v.sku}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].sku = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-full px-1.5 py-1 min-h-[36px] text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 font-mono text-[#231C10] dark:text-neutral-100 focus-ring"
                      />
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDefaultVariant(idx)}
                        className={`min-h-[36px] px-2 py-1 text-[10px] rounded-md border transition-colors focus-ring ${
                          v.isDefault
                            ? 'bg-[#9E7205] text-white border-[#9E7205] font-semibold'
                            : 'bg-[#FFFDF8] dark:bg-neutral-900 text-[#4A3E2D] dark:text-neutral-300 border-[#DEC99C] dark:border-neutral-700 hover:text-[#8C6205] dark:hover:text-[#E5C158] hover:border-[#9E7205] dark:hover:border-[#B8860B]'
                        }`}
                        title={v.isDefault ? 'Default variant shown in catalog' : 'Set as default variant'}
                      >
                        {v.isDefault ? 'Default' : 'Set Default'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#7A694F] dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors focus-ring"
                        title="Remove variant"
                        aria-label={`Remove variant ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar: Images, Status, SEO (1 Col) */}
        <div className="space-y-6">
          {/* Status & Featured */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Catalog Status
            </h2>

            <div className="space-y-1">
              <label htmlFor="product-status" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                Publish Status
              </label>
              <select
                id="product-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
              >
                <option value="ACTIVE">Active</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>
            </div>

            <label htmlFor="product-featured" className="flex items-center gap-2.5 text-xs text-[#231C10] dark:text-neutral-100 cursor-pointer pt-2 min-h-[36px]">
              <input
                id="product-featured"
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="rounded accent-[#9E7205] w-4 h-4 focus-ring"
              />
              <span>Feature on Gallery Homepage</span>
            </label>
          </div>

          {/* Artwork Photos */}
          <ProductImagesField
            title={title}
            images={images}
            onImagesChange={setImages}
            onError={setError}
            onSuccess={handleImageUploadSuccess}
          />

          {/* SEO Metadata */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              SEO & Metadata
            </h2>
            <div className="space-y-1">
              <label htmlFor="product-seo-title" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                SEO Meta Title
              </label>
              <input
                id="product-seo-title"
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="product-seo-description" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                SEO Meta Description
              </label>
              <textarea
                id="product-seo-description"
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}


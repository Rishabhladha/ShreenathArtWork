'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Plus, Trash2, Upload, AlertCircle, CheckCircle2, ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { PATHS } from '@/lib/paths';
import {
  compressImageForUpload,
  uploadFileWithProgress,
  formatUploadErrorMessage,
  COMPRESSION_PROFILES,
  type CompressionQualityProfile,
} from '@/lib/image-compression';

interface VariantInput {
  id?: string;
  size: string;
  frame: string;
  priceRupees: number;
  mrpRupees?: number;
  costPriceRupees?: number;
  sku: string;
  stock: number;
  lowStockThreshold?: number;
  weight?: number;
  hsnCode?: string;
  madeToOrderDays?: number;
  isDefault: boolean;
}

interface ImageInput {
  id?: string;
  url: string;
  altText: string;
  displayOrder: number;
  isPrimary: boolean;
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
  costPrice?: number | null;
  sku: string;
  stock: number;
  lowStockThreshold?: number;
  weight?: number | null;
  hsnCode?: string | null;
  madeToOrderDays?: number | null;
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
  const [tags, setTags] = useState(initialProduct?.tags || '');
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);
  const [status, setStatus] = useState(initialProduct?.status || 'ACTIVE');
  const [seoTitle, setSeoTitle] = useState(initialProduct?.seoTitle || '');
  const [seoDescription, setSeoDescription] = useState(initialProduct?.seoDescription || '');

  const [images, setImages] = useState<ImageInput[]>(
    initialProduct?.images?.map((img: InitialImage, idx: number) => ({
      id: img.id,
      url: img.url,
      altText: img.altText,
      displayOrder: img.displayOrder ?? idx,
      isPrimary: img.isPrimary ?? idx === 0,
    })) || [
      {
        url: '/placeholder-artwork.svg',
        altText: 'Artwork placeholder (Photo to be added)',
        displayOrder: 0,
        isPrimary: true,
      },
    ]
  );

  const [variants, setVariants] = useState<VariantInput[]>(
    initialProduct?.variants?.map((v: InitialVariant) => ({
      id: v.id,
      size: v.size,
      frame: v.frame,
      priceRupees: Math.round(v.price / 100),
      mrpRupees: v.mrp ? Math.round(v.mrp / 100) : undefined,
      costPriceRupees: v.costPrice ? Math.round(v.costPrice / 100) : undefined,
      sku: v.sku,
      stock: v.stock,
      lowStockThreshold: v.lowStockThreshold ?? 2,
      weight: v.weight ?? undefined,
      hsnCode: v.hsnCode || '9701.10.00',
      madeToOrderDays: v.madeToOrderDays ?? undefined,
      isDefault: Boolean(v.isDefault),
    })) || [
      {
        size: '24 x 36 in',
        frame: 'Unframed / Rolled',
        priceRupees: 18000,
        mrpRupees: 21000,
        costPriceRupees: 9000,
        sku: 'SAW-NEW-01',
        stock: 3,
        lowStockThreshold: 2,
        weight: 1200,
        hsnCode: '9701.10.00',
        isDefault: true,
      },
    ]
  );

  interface UploadProgressState {
    stage: 'compressing' | 'uploading';
    percent: number;
    fileSizeKB?: number;
    fileName?: string;
  }

  const [uploading, setUploading] = useState(false);
  const [qualityProfile, setQualityProfile] = useState<CompressionQualityProfile>('art-gallery');
  const [uploadState, setUploadState] = useState<UploadProgressState | null>(null);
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

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    setUploadState({
      stage: 'compressing',
      percent: 0,
      fileName: file.name,
    });

    try {
      // Step 1: Compress image on client side with real-time compression progress
      const compression = await compressImageForUpload(file, {
        profile: qualityProfile,
        onProgress: (progress) => {
          setUploadState((prev) =>
            prev ? { ...prev, stage: 'compressing', percent: Math.round(progress) } : null
          );
        },
      });

      const compressedKB = Math.round(compression.compressedSize / 1024);

      // Step 2: Switch to uploading state
      setUploadState({
        stage: 'uploading',
        percent: 0,
        fileSizeKB: compressedKB,
        fileName: compression.file.name,
      });

      // Guard: Ensure the file can never exceed Vercel's serverless function payload limit
      if (compression.file.size > 4 * 1024 * 1024) {
        throw new Error(
          'Image size could not be optimized below server limit. Please choose a different photo.'
        );
      }

      const formData = new FormData();
      formData.append('file', compression.file);

      // Step 3: Upload with real-time transfer progress tracking
      const data = await uploadFileWithProgress(PATHS.api.upload, formData, (uploadPercent) => {
        setUploadState((prev) =>
          prev ? { ...prev, stage: 'uploading', percent: uploadPercent } : null
        );
      });

      setImages((prev) => {
        // If only the placeholder image exists, replace it with the uploaded image
        const hasOnlyPlaceholder =
          prev.length === 1 && prev[0].url === '/placeholder-artwork.svg';

        if (hasOnlyPlaceholder) {
          return [
            {
              url: data.url,
              altText: `${title || 'Artwork'} photo 1`,
              displayOrder: 0,
              isPrimary: true,
            },
          ];
        }

        return [
          ...prev,
          {
            url: data.url,
            altText: `${title || 'Artwork'} photo ${prev.length + 1}`,
            displayOrder: prev.length,
            isPrimary: prev.length === 0,
          },
        ];
      });

      if (compression.isCompressed) {
        const origMB = (compression.originalSize / (1024 * 1024)).toFixed(2);
        setSuccessMsg(
          `High-fidelity photo uploaded! Preserved${compression.width && compression.height ? ` at ${compression.width}x${compression.height}px` : ''}${compression.qualityUsed ? ` (${Math.round(compression.qualityUsed * 100)}% WebP)` : ''}, reduced from ${origMB} MB to ${compressedKB} KB (-${compression.compressionRatio}%).`
        );
        setTimeout(() => setSuccessMsg(null), 6000);
      }
    } catch (err: unknown) {
      setError(formatUploadErrorMessage(err));
    } finally {
      setUploading(false);
      setUploadState(null);
      e.target.value = '';
    }
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        size: '36 x 48 in',
        frame: 'Teak Wood Frame',
        priceRupees: 25000,
        mrpRupees: 29000,
        costPriceRupees: 12000,
        sku: `SAW-VAR-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        stock: 2,
        lowStockThreshold: 2,
        weight: 2400,
        hsnCode: '9701.10.00',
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
        tags,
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
          costPrice: v.costPriceRupees ? Math.round(v.costPriceRupees * 100) : null,
          lowStockThreshold: v.lowStockThreshold != null ? Number(v.lowStockThreshold) : 2,
          weight: v.weight ? Number(v.weight) : null,
          hsnCode: v.hsnCode || '9701.10.00',
          madeToOrderDays: v.madeToOrderDays ? Number(v.madeToOrderDays) : null,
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
    <form onSubmit={handleSubmit} className="space-y-8 max-w-5xl">
      <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={PATHS.admin.products}
            className="p-1.5 text-slate-500 hover:text-slate-900 border border-[#E2E8F0] bg-white rounded-md transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
              {isEditing && initialProduct ? `Edit: ${initialProduct.title}` : 'Add New Devotional Artwork'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Specify artwork details, stone pigments, dimensions, and sizes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              className="admin-btn-secondary text-xs py-2 px-3 text-rose-700 hover:bg-rose-50 border-rose-200"
            >
              Delete Painting
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="admin-btn-primary text-xs py-2 px-4 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Save Painting'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Details (2 Cols) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="admin-card p-6 space-y-4">
            <h2 className="font-serif text-base font-semibold text-[#0F172A]">
              Painting Details
            </h2>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Painting Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)]"
                placeholder="e.g. Shreenathji Kamal Talai Pichwai"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">URL Slug *</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)] font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-600">Dimensions *</label>
                <input
                  type="text"
                  required
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)]"
                  placeholder="e.g. 24 x 36 inches / 60 x 90 cm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Medium and Materials *</label>
              <input
                type="text"
                required
                value={medium}
                onChange={(e) => setMedium(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)]"
                placeholder="e.g. Natural stone pigments on cotton cloth"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Description and Iconography *</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Care & Preservation</label>
              <input
                type="text"
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors text-[var(--ink-dark)]"
                placeholder="e.g. Keep away from moisture. Dust gently with dry cloth."
              />
            </div>
          </div>

          {/* Variants Table (Size, Frame, Price in INR, MRP, SKU, Stock) */}
          <div className="admin-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-base font-semibold text-[#0F172A]">
                  Size and Framing Variants ({variants.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Each variant has its own price, stock count, and SKU.
                </p>
              </div>
              <button
                type="button"
                onClick={addVariant}
                className="admin-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Add Variant</span>
              </button>
            </div>

            <div className="space-y-4">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-3.5 bg-[var(--surface-2)] border border-[var(--edge)] rounded-md space-y-3 text-xs"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-7 gap-2.5 items-end">
                    <div className="space-y-0.5 sm:col-span-1">
                      <span className="text-[10px] font-medium text-[var(--ink-soft)]">Size</span>
                      <input
                        type="text"
                        value={v.size}
                        placeholder="e.g. 24 x 36 in"
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].size = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-xs border border-[var(--edge)] rounded-md bg-[var(--surface)] text-[var(--ink-dark)] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5 sm:col-span-1">
                      <span className="text-[10px] font-medium text-[var(--ink-soft)]">Framing</span>
                      <input
                        type="text"
                        value={v.frame}
                        placeholder="e.g. Teak Wood"
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].frame = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-xs border border-[var(--edge)] rounded-md bg-[var(--surface)] text-[var(--ink-dark)] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] font-medium text-[var(--ink-soft)]">Price (₹)</span>
                      <input
                        type="number"
                        value={v.priceRupees}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].priceRupees = parseInt(e.target.value || '0', 10);
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-xs border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] font-medium font-mono focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] font-medium text-slate-500">MRP (₹)</span>
                      <input
                        type="number"
                        value={v.mrpRupees || ''}
                        placeholder="Strikethrough"
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].mrpRupees = e.target.value ? parseInt(e.target.value, 10) : undefined;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-xs border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] font-mono focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-semibold text-[#D4AF37]">Cost (₹)</span>
                        <span className="text-[9px] text-slate-400">Profit audit</span>
                      </div>
                      <input
                        type="number"
                        value={v.costPriceRupees || ''}
                        placeholder="Atelier cost"
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].costPriceRupees = e.target.value ? parseInt(e.target.value, 10) : undefined;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-xs border border-[#E2E8F0] rounded-md bg-amber-50/40 text-[#0F172A] font-mono focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] font-medium text-slate-500">Stock</span>
                      <input
                        type="number"
                        value={v.stock}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].stock = parseInt(e.target.value || '0', 10);
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-xs border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] font-mono focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] font-medium text-slate-500">SKU</span>
                      <input
                        type="text"
                        value={v.sku}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].sku = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-full px-1.5 py-1 text-xs border border-[#E2E8F0] rounded-md bg-white font-mono text-[#0F172A] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Secondary row: Logistics, GST HSN, Alert threshold */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2 border-t border-[#E2E8F0] items-center">
                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-500">Low Stock Alert</span>
                      <input
                        type="number"
                        value={v.lowStockThreshold ?? 2}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].lowStockThreshold = parseInt(e.target.value || '2', 10);
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-[11px] border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-500">Weight (grams)</span>
                      <input
                        type="number"
                        value={v.weight || ''}
                        placeholder="e.g. 1500"
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].weight = e.target.value ? parseInt(e.target.value, 10) : undefined;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-[11px] border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-500">HSN Code</span>
                      <input
                        type="text"
                        value={v.hsnCode || '9701.10.00'}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].hsnCode = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-[11px] border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] font-mono focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="space-y-0.5">
                      <span className="text-[10px] text-slate-500">Made to Order (Days)</span>
                      <input
                        type="number"
                        value={v.madeToOrderDays || ''}
                        placeholder="Optional"
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].madeToOrderDays = e.target.value ? parseInt(e.target.value, 10) : undefined;
                          setVariants(copy);
                        }}
                        className="w-full px-2 py-1 text-[11px] border border-[#E2E8F0] rounded-md bg-white text-[#0F172A] focus:border-[#D4AF37] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-3 sm:pt-0">
                      <button
                        type="button"
                        onClick={() => setDefaultVariant(idx)}
                        className={`px-2.5 py-1 text-[10px] rounded-md border font-medium transition-colors ${
                          v.isDefault
                            ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-xs'
                            : 'bg-white text-slate-500 border-[#E2E8F0] hover:text-[#0F172A]'
                        }`}
                        title={v.isDefault ? 'Default variant shown in catalog' : 'Set as default variant'}
                      >
                        {v.isDefault ? 'Default' : 'Set Default'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1 border border-transparent hover:border-rose-200 rounded-md transition-colors"
                        title="Remove variant"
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
          <div className="admin-card p-6 space-y-4">
            <h2 className="font-serif text-base font-semibold text-[#0F172A]">
              Catalog Status
            </h2>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Publish Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md text-[var(--ink-dark)] focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors"
              >
                <option value="ACTIVE">Active (Visible in Catalog)</option>
                <option value="DRAFT">Draft (Hidden)</option>
                <option value="ARCHIVED">Archived (Unlisted)</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#0F172A] cursor-pointer pt-2">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="rounded-sm accent-[#0B132B]"
              />
              <span className="font-medium">Feature on Gallery Homepage</span>
            </label>
          </div>

          {/* Artwork Photos */}
          <div className="admin-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-serif text-base font-semibold text-[#0F172A]">
                  Images ({images.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  High-fidelity stepped Canvas downscaling preserves gold foil and fine pigments.
                </p>
              </div>
              <label
                className={`admin-btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 transition-all ${
                  uploading ? 'opacity-70 cursor-not-allowed pointer-events-none' : 'cursor-pointer'
                }`}
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-[#D4AF37]" />
                )}
                <span>
                  {uploadState
                    ? `${uploadState.stage === 'compressing' ? 'Optimizing' : 'Uploading'} ${uploadState.percent}%`
                    : 'Upload Photo'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>

            {/* Quality Profile Selector */}
            <div className="space-y-1.5 pt-1">
              <label className="block text-xs font-medium text-slate-600">
                Image Optimization Profile
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {(
                  Object.keys(COMPRESSION_PROFILES) as CompressionQualityProfile[]
                ).map((key) => {
                  const prof = COMPRESSION_PROFILES[key];
                  const isActive = qualityProfile === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setQualityProfile(key)}
                      disabled={uploading}
                      className={`text-left p-2.5 rounded-md border transition-all ${
                        isActive
                          ? 'border-[#D4AF37] bg-amber-50/50 shadow-xs'
                          : 'border-[#E2E8F0] bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-semibold ${
                            isActive ? 'text-[#0B132B]' : 'text-slate-700'
                          }`}
                        >
                          {prof.name}
                        </span>
                        {isActive && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 leading-snug">
                        {prof.maxDimension}px • {Math.round(prof.quality * 100)}% quality
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Real-time Loading & Progress Bar State */}
            {uploadState && (
              <div className="p-3 bg-white border border-[#E2E8F0] rounded-md space-y-2 shadow-xs">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#0F172A] flex items-center gap-2">
                    <Loader2 className="w-3.5 h-3.5 text-[#D4AF37] animate-spin shrink-0" />
                    <span>
                      {uploadState.stage === 'compressing'
                        ? 'Preserving fine detail (stepped downsampling)...'
                        : 'Uploading to gallery storage...'}
                    </span>
                  </span>
                  <span className="font-mono font-semibold text-[#0B132B]">
                    {uploadState.percent}%
                  </span>
                </div>

                {/* Visual Progress Bar */}
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#0B132B] h-full rounded-full transition-all duration-150 ease-out"
                    style={{ width: `${Math.max(4, uploadState.percent)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500">
                  <span className="truncate max-w-[200px]" title={uploadState.fileName}>
                    {uploadState.fileName || 'Artwork image'}
                  </span>
                  <span>
                    {uploadState.stage === 'compressing'
                      ? `Max ${COMPRESSION_PROFILES[qualityProfile].maxDimension}px (${Math.round(COMPRESSION_PROFILES[qualityProfile].quality * 100)}% WebP)`
                      : `${uploadState.fileSizeKB ?? ''} KB`}
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {images.map((img, idx) => (
                <div
                  key={idx}
                  className="p-2.5 bg-[var(--surface-2)] border border-[var(--edge)] rounded-md flex items-center gap-3 text-xs"
                >
                  <div className="relative w-12 h-14 bg-[var(--surface)] border border-[var(--edge)] shrink-0 overflow-hidden rounded-md">
                    <Image src={img.url} alt={img.altText} fill className="object-cover" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <input
                      type="text"
                      value={img.altText}
                      onChange={(e) => {
                        const copy = [...images];
                        copy[idx].altText = e.target.value;
                        setImages(copy);
                      }}
                      placeholder="Alt text description"
                      className="w-full px-2 py-1 text-xs border border-[var(--edge)] rounded-md bg-[var(--surface)] text-[var(--ink-dark)] focus:border-[#D4AF37] focus:outline-none"
                    />
                    <span className="text-[10px] text-[var(--ink-muted)]">
                      {idx === 0 ? 'Primary Gallery Cover' : `Photo ${idx + 1}`}
                    </span>
                  </div>
                  {images.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-[var(--ink-muted)] hover:text-rose-600 p-1 transition-colors"
                      title="Remove image"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* SEO Metadata */}
          <div className="admin-card p-6 space-y-3 text-xs">
            <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
              SEO & Metadata
            </h2>
            <div className="space-y-1">
              <label className="block text-slate-600 font-medium">SEO Meta Title</label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Custom meta title..."
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md text-[var(--ink-dark)] focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-slate-600 font-medium">SEO Meta Description</label>
              <textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Custom meta description..."
                className="w-full px-3 py-2 text-xs bg-[var(--surface-2)] border border-[var(--edge)] rounded-md text-[var(--ink-dark)] focus:bg-[var(--surface)] focus:border-[#D4AF37] focus:outline-none transition-colors"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}


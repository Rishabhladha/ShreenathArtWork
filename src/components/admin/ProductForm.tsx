'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Plus,
  Trash2,
  Upload,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Star,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';
import { PATHS } from '@/lib/paths';
import {
  compressImageForUpload,
  uploadFileWithProgress,
  formatUploadErrorMessage,
} from '@/lib/image-compression';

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

interface UploadProgressState {
  currentFile: number;
  totalFiles: number;
  fileName: string;
  stageText: string;
  percent: number;
  totalSavedKB?: number;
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
      sku: v.sku,
      stock: v.stock,
      isDefault: Boolean(v.isDefault),
    })) || [
      {
        size: '24 x 36 in',
        frame: 'Unframed / Rolled',
        priceRupees: 18000,
        mrpRupees: 21000,
        sku: 'SAW-NEW-' + Math.random().toString(36).substring(2, 6).toUpperCase(),
        stock: 3,
        isDefault: true,
      },
    ]
  );

  const [uploading, setUploading] = useState(false);
  const [uploadState, setUploadState] = useState<UploadProgressState | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Drag and Drop state
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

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

  /**
   * Unified image upload handler:
   * Handles single or multiple files with a single progress bar and single high-fidelity optimization.
   */
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    setUploading(true);
    setError(null);
    setSuccessMsg(null);

    const totalFiles = files.length;
    let totalSaved = 0;
    const uploadedImagesList: Array<{ url: string; altText: string }> = [];

    try {
      for (let i = 0; i < totalFiles; i++) {
        const file = files[i];
        const fileWeight = 100 / totalFiles;
        const basePercent = i * fileWeight;

        // Stage 1: Compressing
        setUploadState({
          currentFile: i + 1,
          totalFiles,
          fileName: file.name,
          stageText: `Optimizing photo ${i + 1} of ${totalFiles}...`,
          percent: Math.round(basePercent + 10),
        });

        // Use single optimal profile: art-gallery
        const compression = await compressImageForUpload(file, {
          profile: 'art-gallery',
          onProgress: (progress) => {
            const compContribution = (progress / 100) * (fileWeight * 0.45);
            setUploadState((prev) =>
              prev
                ? {
                    ...prev,
                    percent: Math.min(98, Math.round(basePercent + compContribution)),
                  }
                : null
            );
          },
        });

        if (compression.isCompressed) {
          totalSaved += Math.max(0, compression.originalSize - compression.compressedSize);
        }

        if (compression.file.size > 4.5 * 1024 * 1024) {
          throw new Error(
            `Image "${file.name}" exceeds upload limits even after compression. Please use a smaller photo.`
          );
        }

        // Stage 2: Uploading
        setUploadState({
          currentFile: i + 1,
          totalFiles,
          fileName: compression.file.name,
          stageText: `Uploading photo ${i + 1} of ${totalFiles}...`,
          percent: Math.round(basePercent + fileWeight * 0.5),
        });

        const formData = new FormData();
        formData.append('file', compression.file);

        const data = await uploadFileWithProgress(PATHS.api.upload, formData, (upPercent) => {
          const upContribution = fileWeight * 0.5 + (upPercent / 100) * (fileWeight * 0.5);
          setUploadState((prev) =>
            prev
              ? {
                  ...prev,
                  percent: Math.min(99, Math.round(basePercent + upContribution)),
                }
              : null
          );
        });

        uploadedImagesList.push({
          url: data.url,
          altText: `${title || 'Devotional Artwork'} photo`,
        });
      }

      // Append or replace placeholder
      setImages((prev) => {
        const hasOnlyPlaceholder =
          prev.length === 1 && prev[0].url === '/placeholder-artwork.svg';

        const existing = hasOnlyPlaceholder ? [] : prev;
        const startIdx = existing.length;

        const newItems: ImageInput[] = uploadedImagesList.map((item, idx) => ({
          url: item.url,
          altText: `${item.altText} ${startIdx + idx + 1}`,
          displayOrder: startIdx + idx,
          isPrimary: startIdx === 0 && idx === 0,
        }));

        const combined = [...existing, ...newItems];
        return combined.map((img, idx) => ({
          ...img,
          displayOrder: idx,
          isPrimary: idx === 0,
        }));
      });

      const savedKB = Math.round(totalSaved / 1024);
      setSuccessMsg(
        totalFiles === 1
          ? `Photo successfully optimized and uploaded! ${savedKB > 0 ? `Saved ${savedKB} KB with high-fidelity WebP.` : ''}`
          : `Successfully processed and uploaded ${totalFiles} photos!`
      );
      setTimeout(() => setSuccessMsg(null), 6000);
    } catch (err: unknown) {
      setError(formatUploadErrorMessage(err));
    } finally {
      setUploading(false);
      setUploadState(null);
      e.target.value = '';
    }
  };

  // Drag and drop handlers
  const handleDragStart = (idx: number) => {
    setDraggedIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === idx) return;
    setDragOverIdx(idx);
  };

  const handleDrop = (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === targetIdx) return;

    setImages((prev) => {
      const list = [...prev];
      const [moved] = list.splice(draggedIdx, 1);
      list.splice(targetIdx, 0, moved);
      return list.map((item, i) => ({
        ...item,
        displayOrder: i,
        isPrimary: i === 0,
      }));
    });

    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const handleDragEnd = () => {
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const moveImage = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= images.length) return;
    setImages((prev) => {
      const list = [...prev];
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return list.map((item, i) => ({
        ...item,
        displayOrder: i,
        isPrimary: i === 0,
      }));
    });
  };

  const setAsCover = (idx: number) => {
    if (idx === 0) return;
    moveImage(idx, 0);
  };

  const addVariant = () => {
    setVariants((prev) => [
      ...prev,
      {
        size: '36 x 48 in',
        frame: 'Teak Wood Frame',
        priceRupees: 25000,
        sku: `SAW-VAR-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
        stock: 2,
        isDefault: false,
      },
    ]);
  };

  const removeVariant = (index: number) => {
    if (variants.length <= 1) {
      setError('An artwork must have at least one variant.');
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

    if (!title.trim()) {
      setError('Please enter a painting title.');
      return;
    }

    if (!slug.trim()) {
      setError('Please provide a unique URL slug.');
      return;
    }

    if (!categoryId) {
      setError('Please select an artwork category.');
      return;
    }

    if (variants.length === 0) {
      setError('Please provide at least one size & frame variant.');
      return;
    }

    for (const v of variants) {
      if (!v.size.trim() || !v.sku.trim()) {
        setError('Every variant must specify a Size and unique SKU.');
        return;
      }
      if (isNaN(v.priceRupees) || v.priceRupees <= 0) {
        setError('Variant price must be greater than zero.');
        return;
      }
    }

    const validImages = images.filter((img) => img.url.trim().length > 0);
    if (validImages.length === 0) {
      setError('Please upload at least one image of the artwork.');
      return;
    }

    setSubmitting(true);

    try {
      const payload = {
        title: title.trim(),
        slug: slug.trim(),
        description: description.trim(),
        categoryId,
        medium: medium.trim(),
        dimensions: dimensions.trim(),
        careInstructions: careInstructions.trim(),
        tags: tags.trim(),
        featured,
        status,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
        images: validImages.map((img, idx) => ({
          id: img.id,
          url: img.url,
          altText: img.altText.trim() || `${title} photo ${idx + 1}`,
          displayOrder: idx,
          isPrimary: idx === 0,
        })),
        variants: variants.map((v) => ({
          id: v.id,
          size: v.size.trim(),
          frame: v.frame.trim(),
          price: Math.round(v.priceRupees * 100),
          mrp: v.mrpRupees ? Math.round(v.mrpRupees * 100) : null,
          sku: v.sku.trim(),
          stock: Number(v.stock) || 0,
          isDefault: v.isDefault,
        })),
      };

      const endpoint = isEditing && initialProduct?.id
        ? PATHS.api.admin.product(initialProduct.id)
        : PATHS.api.admin.products;

      const method = isEditing ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save artwork record');
      }

      setSuccessMsg(isEditing ? 'Painting updated successfully!' : 'Painting added to gallery catalog!');
      router.push(PATHS.admin.products);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Technical error saving product');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!initialProduct?.id) return;
    if (!confirm(`Are you sure you want to permanently delete "${initialProduct.title}"?`)) {
      return;
    }

    try {
      const res = await fetch(PATHS.api.admin.product(initialProduct.id), {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to delete');
      }

      router.push(PATHS.admin.products);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not delete product');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-6xl">
      {/* Top action bar (FundsRoom style) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white border border-slate-200/80 rounded-xl p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <Link
            href={PATHS.admin.products}
            className="p-2 text-slate-500 hover:text-slate-800 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-semibold text-xl text-slate-900 tracking-tight">
              {isEditing && initialProduct ? `Edit: ${initialProduct.title}` : 'Add New Artwork'}
            </h1>
            <p className="text-xs text-slate-500">
              Configure artwork title, dimensions, variants, pricing, and high-fidelity photos.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isEditing && (
            <button
              type="button"
              onClick={handleDelete}
              className="px-3 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
            >
              Delete Artwork
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs disabled:opacity-60 flex items-center gap-1.5"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{submitting ? 'Saving Artwork...' : isEditing ? 'Save Changes' : 'Publish Artwork'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Details & Variants */}
        <div className="lg:col-span-2 space-y-6">
          {/* Main Info Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-4 shadow-xs">
            <h2 className="font-semibold text-base text-slate-900 border-b border-slate-100 pb-3">
              Artwork Specifications
            </h2>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Painting Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-900 outline-none"
                placeholder="e.g. Shreenathji Kamal Talai Pichwai"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">URL Slug *</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 font-mono text-slate-900 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700">Dimensions *</label>
                <input
                  type="text"
                  required
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
                  placeholder="e.g. 24 x 36 inches / 60 x 90 cm"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Medium & Materials *</label>
              <input
                type="text"
                required
                value={medium}
                onChange={(e) => setMedium(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
                placeholder="e.g. Natural stone pigments on cotton cloth"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Description & Iconography *</label>
              <textarea
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
                placeholder="Describe spiritual significance, color symbolism, and heritage details..."
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Care & Preservation</label>
              <input
                type="text"
                value={careInstructions}
                onChange={(e) => setCareInstructions(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
                placeholder="e.g. Keep away from moisture. Dust gently with dry cloth."
              />
            </div>
          </div>

          {/* Variants Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-semibold text-base text-slate-900">
                  Size & Framing Variants ({variants.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage independent dimensions, frames, prices in INR, SKUs, and stock levels.
                </p>
              </div>
              <button
                type="button"
                onClick={addVariant}
                className="px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Variant</span>
              </button>
            </div>

            <div className="space-y-3">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-center text-xs"
                >
                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase font-mono">Size</span>
                    <input
                      type="text"
                      value={v.size}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].size = e.target.value;
                        setVariants(copy);
                      }}
                      className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
                    />
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase font-mono">Framing</span>
                    <input
                      type="text"
                      value={v.frame}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].frame = e.target.value;
                        setVariants(copy);
                      }}
                      className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-900"
                    />
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase font-mono">Price (₹)</span>
                    <input
                      type="number"
                      value={v.priceRupees}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].priceRupees = parseInt(e.target.value || '0', 10);
                        setVariants(copy);
                      }}
                      className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white font-mono text-slate-900 font-semibold"
                    />
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase font-mono">MRP (₹)</span>
                    <input
                      type="number"
                      value={v.mrpRupees || ''}
                      placeholder="Optional"
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].mrpRupees = e.target.value ? parseInt(e.target.value, 10) : undefined;
                        setVariants(copy);
                      }}
                      className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white font-mono text-slate-700"
                    />
                  </div>

                  <div className="space-y-0.5">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase font-mono">Stock</span>
                    <input
                      type="number"
                      value={v.stock}
                      onChange={(e) => {
                        const copy = [...variants];
                        copy[idx].stock = parseInt(e.target.value || '0', 10);
                        setVariants(copy);
                      }}
                      className="w-full px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white font-mono font-bold text-slate-900"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 sm:pt-0">
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-semibold text-slate-500 uppercase font-mono">SKU</span>
                      <input
                        type="text"
                        value={v.sku}
                        onChange={(e) => {
                          const copy = [...variants];
                          copy[idx].sku = e.target.value;
                          setVariants(copy);
                        }}
                        className="w-24 px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white font-mono text-slate-800"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 mt-2">
                      <button
                        type="button"
                        onClick={() => setDefaultVariant(idx)}
                        className={`px-2 py-1 text-[10px] rounded-lg border font-semibold transition-colors ${
                          v.isDefault
                            ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                        }`}
                        title={v.isDefault ? 'Default variant' : 'Set as default'}
                      >
                        {v.isDefault ? 'Default' : 'Set'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeVariant(idx)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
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

        {/* Right Column (1 Col): Images (Drag & Drop), Status, SEO */}
        <div className="space-y-6">
          {/* Status & Featured */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-xs">
            <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2">
              Catalog Status
            </h2>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">Publishing State</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 font-medium outline-none"
              >
                <option value="ACTIVE">Active (Live in Catalog)</option>
                <option value="DRAFT">Draft (Hidden)</option>
                <option value="ARCHIVED">Archived (Unlisted)</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded-sm border-slate-300 focus:ring-blue-500"
              />
              <span className="font-medium">Feature on Gallery Homepage</span>
            </label>
          </div>

          {/* Artwork Photos (Single unified compression + Drag & drop order + Single progress bar) */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-semibold text-sm text-slate-900">
                  Artwork Images ({images.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Drag & drop cards to reorder. First image is the Cover.
                </p>
              </div>

              <label
                className={`px-3 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-all flex items-center gap-1.5 ${
                  uploading ? 'opacity-70 cursor-not-allowed pointer-events-none' : 'cursor-pointer'
                }`}
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{uploading ? 'Processing...' : 'Upload Photos'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>

            {/* SINGLE Unified Loading & Progress Bar (No double bars!) */}
            {uploadState && (
              <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <Loader2 className="w-4 h-4 text-blue-600 animate-spin shrink-0" />
                    <span>{uploadState.stageText}</span>
                  </div>
                  <span className="font-mono font-bold text-blue-600 text-sm">
                    {uploadState.percent}%
                  </span>
                </div>

                {/* Single Smooth Progress Bar */}
                <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-600 h-full rounded-full transition-all duration-200 ease-out"
                    style={{ width: `${Math.max(4, uploadState.percent)}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span className="truncate max-w-[200px]" title={uploadState.fileName}>
                    {uploadState.fileName}
                  </span>
                  <span>High-Fidelity WebP Optimization</span>
                </div>
              </div>
            )}

            {/* Drag & Drop Reorderable Images List */}
            <div className="space-y-2.5">
              {images.map((img, idx) => {
                const isDragSource = draggedIdx === idx;
                const isDragOver = dragOverIdx === idx;

                return (
                  <div
                    key={img.id || img.url + idx}
                    draggable
                    onDragStart={() => handleDragStart(idx)}
                    onDragOver={(e) => handleDragOver(e, idx)}
                    onDrop={(e) => handleDrop(e, idx)}
                    onDragEnd={handleDragEnd}
                    className={`p-2.5 rounded-xl border transition-all duration-150 flex items-center gap-2.5 text-xs bg-slate-50/80 hover:bg-slate-50 cursor-grab active:cursor-grabbing ${
                      isDragSource
                        ? 'opacity-40 border-dashed border-blue-500 scale-98'
                        : isDragOver
                        ? 'border-blue-500 ring-2 ring-blue-300 bg-blue-50/40'
                        : 'border-slate-200'
                    }`}
                  >
                    {/* Drag Handle Grip */}
                    <div
                      className="text-slate-400 hover:text-slate-600 p-1 cursor-grab"
                      title="Drag to reorder"
                    >
                      <GripVertical className="w-4 h-4" />
                    </div>

                    {/* Image Preview with Cover Indicator */}
                    <div className="relative w-12 h-14 bg-white border border-slate-200 shrink-0 overflow-hidden rounded-lg">
                      <Image src={img.url} alt={img.altText} fill className="object-cover" />
                      {idx === 0 && (
                        <div className="absolute top-0 left-0 right-0 bg-blue-600 text-white text-[8px] font-bold text-center py-0.5 tracking-wider uppercase">
                          Cover
                        </div>
                      )}
                    </div>

                    {/* Image Info & Alt text */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <input
                        type="text"
                        value={img.altText}
                        onChange={(e) => {
                          const copy = [...images];
                          copy[idx].altText = e.target.value;
                          setImages(copy);
                        }}
                        placeholder="Alt description for search & SEO"
                        className="w-full px-2 py-1 text-xs border border-slate-200 rounded-lg bg-white text-slate-800"
                      />
                      <div className="flex items-center gap-2 text-[10px] text-slate-500">
                        <span className="font-mono font-semibold">
                          #{idx + 1}
                        </span>
                        {idx === 0 ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-blue-600">
                            <Star className="w-3 h-3 fill-blue-600" /> Primary Cover Image
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAsCover(idx)}
                            className="text-blue-600 hover:underline font-medium"
                          >
                            Set as Cover
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Move Up/Down Buttons */}
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, idx - 1)}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 rounded"
                        title="Move Up"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, idx + 1)}
                        className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-20 rounded"
                        title="Move Down"
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Remove button */}
                    {images.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors shrink-0"
                        title="Delete photo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SEO Metadata */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-3 shadow-xs">
            <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2">
              SEO & Social Sharing
            </h2>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">SEO Meta Title</label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Custom title tag..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">SEO Meta Description</label>
              <textarea
                rows={2}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Google search summary..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

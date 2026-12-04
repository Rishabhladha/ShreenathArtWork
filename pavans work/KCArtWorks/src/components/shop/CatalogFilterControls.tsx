'use client';

import React, { useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PATHS } from '@/lib/paths';
import { PRICE_PRESETS, SORT_OPTIONS } from '@/lib/catalog-constants';
import { useDialogLightDismiss } from '@/hooks/use-dialog-light-dismiss';
import { SlidersHorizontal, X, Check } from 'lucide-react';

interface CategoryOption {
  id: string;
  name: string;
  slug: string;
}

interface CatalogFilterControlsProps {
  categories: CategoryOption[];
  currentCategory: string;
  currentSearch: string;
  currentSort: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly: boolean;
}

export function CatalogFilterControls({
  categories,
  currentCategory,
  currentSearch,
  currentSort,
  minPrice,
  maxPrice,
  inStockOnly,
}: CatalogFilterControlsProps) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useDialogLightDismiss(dialogRef);

  const [draftCategory, setDraftCategory] = useState(currentCategory);
  const [draftMin, setDraftMin] = useState<number | undefined>(minPrice);
  const [draftMax, setDraftMax] = useState<number | undefined>(maxPrice);
  const [draftInStock, setDraftInStock] = useState(inStockOnly);
  const [draftSort, setDraftSort] = useState(currentSort);

  const activeCount =
    (currentCategory ? 1 : 0) +
    (minPrice !== undefined || maxPrice !== undefined ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const openDrawer = () => {
    setDraftCategory(currentCategory);
    setDraftMin(minPrice);
    setDraftMax(maxPrice);
    setDraftInStock(inStockOnly);
    setDraftSort(currentSort);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  };

  const closeDrawer = () => {
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  };

  const handleApply = () => {
    router.push(
      PATHS.catalog({
        category: draftCategory || undefined,
        search: currentSearch || undefined,
        sort: draftSort || 'newest',
        page: '1',
        minPrice: draftMin !== undefined ? String(draftMin) : undefined,
        maxPrice: draftMax !== undefined ? String(draftMax) : undefined,
        inStock: draftInStock ? 'true' : undefined,
      })
    );
    closeDrawer();
  };

  const handleReset = () => {
    router.push(PATHS.catalog({ search: currentSearch || undefined }));
    closeDrawer();
  };

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={openDrawer}
        className="min-h-[44px] px-4 py-2 bg-[#FFFDF8] border border-[#DEC99C] hover:border-[#B8860B] rounded-md text-xs font-semibold text-[#231C10] inline-flex items-center gap-2 focus-ring"
      >
        <SlidersHorizontal className="w-4 h-4 text-[#8C6205]" />
        <span>Filters &amp; Sort</span>
        {activeCount > 0 && (
          <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#9E7205] text-white text-[10px] font-bold inline-flex items-center justify-center">
            {activeCount}
          </span>
        )}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        {...({ closedby: 'any' } as Record<string, string>)}
        className="m-auto w-[calc(100vw-1.5rem)] max-w-md max-h-[85vh] p-0 bg-[#FFFDF8] text-[#231C10] border border-[#DEC99C] rounded-lg shadow-xl overscroll-contain backdrop:bg-[#231C10]/50 backdrop:overflow-hidden backdrop:overscroll-contain open:flex open:flex-col"
      >
        <div className="flex items-center justify-between px-5 py-4 bg-[#FFFDF8] border-b border-[#DEC99C] shrink-0">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-[#8C6205]" />
            <p id={titleId} className="text-base font-semibold text-[#231C10]">
              Filter Paintings
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            autoFocus
            aria-label="Close filters"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-[#7A694F] hover:text-[#231C10] border border-[#DEC99C] rounded-md bg-[#FFFDF8] focus-ring"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-6 overflow-y-auto flex-1">
          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7A694F]">
              Collection
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={!draftCategory}
                onClick={() => setDraftCategory('')}
                className={`min-h-[44px] px-3.5 py-2 text-xs rounded-md border transition-colors focus-ring ${
                  !draftCategory
                    ? 'bg-[#9E7205] text-white border-[#9E7205] font-semibold'
                    : 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] hover:border-[#C59B27]'
                }`}
              >
                All Paintings
              </button>
              {categories.map((cat) => {
                const isSelected = draftCategory === cat.slug;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setDraftCategory(cat.slug)}
                    className={`min-h-[44px] px-3.5 py-2 text-xs rounded-md border transition-colors focus-ring ${
                      isSelected
                        ? 'bg-[#9E7205] text-white border-[#9E7205] font-semibold'
                        : 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] hover:border-[#C59B27]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#DEC99C]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7A694F]">
              Price Range
            </p>
            <div className="grid grid-cols-1 gap-2">
              {PRICE_PRESETS.map((preset) => {
                const isSelected = draftMin === preset.min && draftMax === preset.max;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setDraftMin(preset.min);
                      setDraftMax(preset.max);
                    }}
                    className={`min-h-[44px] px-3.5 py-2 text-xs rounded-md border flex items-center justify-between transition-colors focus-ring ${
                      isSelected
                        ? 'bg-[#F8EED3] text-[#8C6205] border-[#9E7205] font-semibold'
                        : 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] hover:border-[#C59B27]'
                    }`}
                  >
                    <span>{preset.label}</span>
                    {isSelected && <Check className="w-4 h-4 text-[#8C6205]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#DEC99C]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7A694F]">
              Availability
            </p>
            <button
              type="button"
              aria-pressed={draftInStock}
              onClick={() => setDraftInStock((prev) => !prev)}
              className={`w-full min-h-[44px] px-3.5 py-2 text-xs rounded-md border flex items-center justify-between transition-colors focus-ring ${
                draftInStock
                  ? 'bg-[#F8EED3] text-[#8C6205] border-[#9E7205] font-semibold'
                  : 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] hover:border-[#C59B27]'
              }`}
            >
              <span>In stock only</span>
              {draftInStock && <Check className="w-4 h-4 text-[#8C6205]" />}
            </button>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-[#DEC99C]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#7A694F]">
              Sort
            </p>
            <div className="grid grid-cols-2 gap-2">
              {SORT_OPTIONS.map((opt) => {
                const isSelected = draftSort === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setDraftSort(opt.key)}
                    className={`min-h-[44px] px-3 py-2 text-xs rounded-md border text-left transition-colors focus-ring ${
                      isSelected
                        ? 'bg-[#F8EED3] text-[#8C6205] border-[#9E7205] font-semibold'
                        : 'bg-[#FFFDF8] text-[#4A3E2D] border-[#DEC99C] hover:border-[#C59B27]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-4 bg-[#FFFDF8] border-t border-[#DEC99C] flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="btn-secondary min-h-[44px] flex-1 text-xs"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="btn-primary min-h-[44px] flex-1 text-xs"
          >
            Apply Filters
          </button>
        </div>
      </dialog>
    </div>
  );
}

'use client';

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';
import {
  COMPRESSION_PROFILES,
  type CompressionQualityProfile,
  compressImageForUpload,
  formatFileSize,
  formatUploadErrorMessage,
  uploadFileWithProgress,
} from '@/lib/image-compression';

export interface ProductImageInput {
  id?: string;
  clientId: string;
  url: string;
  altText: string;
  displayOrder: number;
  isPrimary: boolean;
}

interface UploadProgressState {
  stage: 'compressing' | 'uploading';
  percent: number;
  fileSizeKB?: number;
  fileName?: string;
  currentIndex: number;
  totalFiles: number;
}

interface ProductImagesFieldProps {
  title: string;
  images: ProductImageInput[];
  onImagesChange: React.Dispatch<React.SetStateAction<ProductImageInput[]>>;
  onError: (message: string | null) => void;
  onSuccess: (message: string | null) => void;
}

const ACCEPTED_UPLOAD_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Pure helper to reorder an array of product images and keep displayOrder / isPrimary in sync.
 */
export function reorderProductImages(
  list: ProductImageInput[],
  fromIndex: number,
  toIndex: number
): ProductImageInput[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= list.length ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return list;
  }

  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);

  return next.map((img, idx) => ({
    ...img,
    displayOrder: idx,
    isPrimary: idx === 0,
  }));
}

function createClientId(prefix = 'img'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function ProductImagesField({
  title,
  images,
  onImagesChange,
  onError,
  onSuccess,
}: ProductImagesFieldProps) {
  const [profile, setProfile] = useState<CompressionQualityProfile>('art-gallery');
  const [uploading, setUploading] = useState(false);
  const [uploadState, setUploadState] = useState<UploadProgressState | null>(null);
  const [lastCompressionNote, setLastCompressionNote] = useState<string | null>(null);
  const [isFileDragOver, setIsFileDragOver] = useState(false);

  // Pointer & keyboard reorder state
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [keyboardGrabbedId, setKeyboardGrabbedId] = useState<string | null>(null);
  const [reorderStatus, setReorderStatus] = useState('');

  const listRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const handleRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const upButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const downButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const activePointerIdRef = useRef<number | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const dropIndexRef = useRef<number | null>(null);
  const startClientYRef = useRef<number>(0);
  const siblingRectsRef = useRef<Array<{ top: number; height: number; left: number; width: number }>>([]);
  const keyboardOriginalListRef = useRef<ProductImageInput[] | null>(null);
  const isMovingRef = useRef(false);
  const flipPendingRef = useRef<Map<string, DOMRect> | null>(null);
  const pendingFocusRef = useRef<{ type: 'handle' | 'up' | 'down'; clientId: string } | null>(null);
  const announceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const profileSelectId = useId();
  const fileInputId = useId();

  const announceReorder = useCallback((message: string) => {
    if (announceTimeoutRef.current) {
      clearTimeout(announceTimeoutRef.current);
    }
    setReorderStatus('');
    announceTimeoutRef.current = setTimeout(() => {
      setReorderStatus(message);
    }, 60);
  }, []);

  useEffect(() => {
    return () => {
      if (announceTimeoutRef.current) {
        clearTimeout(announceTimeoutRef.current);
      }
    };
  }, []);

  const capturePreMoveRects = useCallback(() => {
    const rects = new Map<string, DOMRect>();
    itemRefs.current.forEach((el, id) => {
      if (el) {
        el.getAnimations().forEach((anim) => anim.finish());
        rects.set(id, el.getBoundingClientRect());
      }
    });
    return rects;
  }, []);

  useLayoutEffect(() => {
    const preRects = flipPendingRef.current;
    if (preRects) {
      flipPendingRef.current = null;
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (!prefersReducedMotion) {
        itemRefs.current.forEach((el, id) => {
          const oldRect = preRects.get(id);
          if (!oldRect || !el) return;
          const newRect = el.getBoundingClientRect();
          const dy = oldRect.top - newRect.top;
          if (Math.abs(dy) < 1) return;
          el.animate(
            [
              { transform: `translate3d(0, ${dy}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: 180,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }
          );
        });
      }
    }

    const focusTarget = pendingFocusRef.current;
    if (focusTarget) {
      pendingFocusRef.current = null;
      const itemEl = itemRefs.current.get(focusTarget.clientId);
      if (itemEl && typeof itemEl.scrollIntoView === 'function') {
        itemEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
      const targetBtn =
        focusTarget.type === 'handle'
          ? handleRefs.current.get(focusTarget.clientId)
          : focusTarget.type === 'up'
            ? upButtonRefs.current.get(focusTarget.clientId)
            : downButtonRefs.current.get(focusTarget.clientId);
      targetBtn?.focus({ preventScroll: true });
      isMovingRef.current = false;
    }
  }, [images]);

  const clearDropMarker = useCallback(() => {
    const listEl = listRef.current;
    if (!listEl) return;
    listEl.removeAttribute('data-drop');
    listEl.removeAttribute('data-dragging');
    listEl.style.removeProperty('--drop-x');
    listEl.style.removeProperty('--drop-y');
    listEl.style.removeProperty('--drop-w');
    listEl.style.removeProperty('--drop-h');
  }, []);

  const updateDropIndicator = useCallback((clientY: number) => {
    const listEl = listRef.current;
    const dragIdx = dragIndexRef.current;
    const rects = siblingRectsRef.current;
    if (!listEl || dragIdx === null || rects.length === 0) return;

    const firstRect = rects[0];
    const lastRect = rects[rects.length - 1];
    const clampedY = Math.min(Math.max(clientY, firstRect.top), lastRect.top + lastRect.height);

    let dropIdx = rects.length;
    for (let i = 0; i < rects.length; i++) {
      const midpoint = rects[i].top + rects[i].height / 2;
      if (clampedY < midpoint) {
        dropIdx = i;
        break;
      }
    }

    dropIndexRef.current = dropIdx;

    // Skip marker when drop spot is the item's own slot
    if (dropIdx === dragIdx || dropIdx === dragIdx + 1) {
      listEl.removeAttribute('data-drop');
      return;
    }

    let markerY: number;
    if (dropIdx === 0) {
      markerY = firstRect.top - 4;
    } else if (dropIdx === rects.length) {
      markerY = lastRect.top + lastRect.height + 4;
    } else {
      const prev = rects[dropIdx - 1];
      const next = rects[dropIdx];
      markerY = (prev.top + prev.height + next.top) / 2;
    }

    listEl.setAttribute('data-drop', 'true');
    listEl.style.setProperty('--drop-x', `${firstRect.left}px`);
    listEl.style.setProperty('--drop-y', `${markerY}px`);
    listEl.style.setProperty('--drop-w', `${firstRect.width}px`);
    listEl.style.setProperty('--drop-h', '2px');
  }, []);

  const commitImageMove = useCallback(
    (
      fromIndex: number,
      toIndex: number,
      focusAfter?: { type: 'handle' | 'up' | 'down'; clientId: string },
      preCapturedRects?: Map<string, DOMRect>
    ) => {
      if (fromIndex === toIndex) return;
      flipPendingRef.current = preCapturedRects ?? capturePreMoveRects();
      if (focusAfter) {
        isMovingRef.current = true;
        pendingFocusRef.current = focusAfter;
      }

      onImagesChange((prev) => {
        const reordered = reorderProductImages(prev, fromIndex, toIndex);
        const targetPos = toIndex + 1;
        const primaryNote = targetPos === 1 ? ' — Primary Gallery Cover' : '';
        announceReorder(`Moved photo to position ${targetPos} of ${reordered.length}${primaryNote}.`);
        return reordered;
      });
    },
    [announceReorder, capturePreMoveRects, onImagesChange]
  );

  const finishPointerDrag = useCallback(
    (commitMove: boolean) => {
      const dragIdx = dragIndexRef.current;
      const dropIdx = dropIndexRef.current;

      activePointerIdRef.current = null;
      dragIndexRef.current = null;
      dropIndexRef.current = null;
      siblingRectsRef.current = [];
      clearDropMarker();
      setDraggingIndex(null);
      setDragOffsetY(0);

      if (!commitMove) {
        announceReorder('Image reordering cancelled.');
        return;
      }

      if (dragIdx !== null && dropIdx !== null) {
        const targetIdx = dropIdx > dragIdx ? dropIdx - 1 : dropIdx;
        if (targetIdx !== dragIdx) {
          commitImageMove(dragIdx, targetIdx);
        }
      }
    },
    [announceReorder, clearDropMarker, commitImageMove]
  );

  useEffect(() => {
    if (draggingIndex === null) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerId !== activePointerIdRef.current) return;
      setDragOffsetY(e.clientY - startClientYRef.current);
      updateDropIndicator(e.clientY);
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerId !== activePointerIdRef.current) return;
      finishPointerDrag(true);
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (e.pointerId !== activePointerIdRef.current) return;
      finishPointerDrag(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishPointerDrag(false);
      }
    };

    document.addEventListener('pointermove', handlePointerMove);
    document.addEventListener('pointerup', handlePointerUp);
    document.addEventListener('pointercancel', handlePointerCancel);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('pointercancel', handlePointerCancel);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [draggingIndex, finishPointerDrag, updateDropIndicator]);

  const handlePointerDownOnHandle = (e: React.PointerEvent<HTMLButtonElement>, index: number) => {
    if (images.length <= 1 || e.button !== 0 || activePointerIdRef.current !== null) return;
    e.preventDefault();

    // Exit keyboard grab mode if active
    setKeyboardGrabbedId(null);

    const listEl = listRef.current;
    if (listEl) {
      listEl.setAttribute('data-dragging', 'true');
    }

    const rects: Array<{ top: number; height: number; left: number; width: number }> = [];
    images.forEach((img) => {
      const el = itemRefs.current.get(img.clientId);
      if (el) {
        const r = el.getBoundingClientRect();
        rects.push({ top: r.top, height: r.height, left: r.left, width: r.width });
      }
    });

    siblingRectsRef.current = rects;
    activePointerIdRef.current = e.pointerId;
    dragIndexRef.current = index;
    dropIndexRef.current = index;
    startClientYRef.current = e.clientY;

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events in tests may not support setPointerCapture
    }

    setDraggingIndex(index);
    setDragOffsetY(0);
    updateDropIndicator(e.clientY);
  };

  const handleLostPointerCapture = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerId === activePointerIdRef.current) {
      finishPointerDrag(true);
    }
  };

  const handleDragHandleKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    img: ProductImageInput,
    index: number
  ) => {
    if (images.length <= 1) return;

    const isGrabbed = keyboardGrabbedId === img.clientId;

    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (isGrabbed) {
        setKeyboardGrabbedId(null);
        keyboardOriginalListRef.current = null;
        announceReorder(
          `Dropped photo at position ${index + 1} of ${images.length}${
            index === 0 ? ' — Primary Gallery Cover' : ''
          }.`
        );
      } else {
        keyboardOriginalListRef.current = images;
        setKeyboardGrabbedId(img.clientId);
        announceReorder(
          `Grabbed photo ${index + 1} of ${images.length}. Use Up and Down arrow keys to move, Space or Enter to drop, Escape to cancel.`
        );
      }
      return;
    }

    if (!isGrabbed) return;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (index > 0) {
        commitImageMove(index, index - 1, { type: 'handle', clientId: img.clientId });
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (index < images.length - 1) {
        commitImageMove(index, index + 1, { type: 'handle', clientId: img.clientId });
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      const original = keyboardOriginalListRef.current;
      setKeyboardGrabbedId(null);
      keyboardOriginalListRef.current = null;
      if (original) {
        flipPendingRef.current = capturePreMoveRects();
        isMovingRef.current = true;
        pendingFocusRef.current = { type: 'handle', clientId: img.clientId };
        onImagesChange(original);
      }
      announceReorder('Image reordering cancelled.');
    }
  };

  const handleButtonMove = (img: ProductImageInput, index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    // Keep focus on the activated button unless it becomes disabled at the boundary
    const nextFocusType: 'up' | 'down' =
      direction === 'up' && targetIndex === 0
        ? 'down'
        : direction === 'down' && targetIndex === images.length - 1
          ? 'up'
          : direction;

    commitImageMove(index, targetIndex, { type: nextFocusType, clientId: img.clientId });
  };

  const handleRemoveImage = (clientId: string) => {
    onImagesChange((prev) => {
      const filtered = prev.filter((img) => img.clientId !== clientId);
      return filtered.map((img, idx) => ({
        ...img,
        displayOrder: idx,
        isPrimary: idx === 0,
      }));
    });
  };

  const processUploadFiles = async (fileList: FileList | File[]) => {
    const candidates = Array.from(fileList);
    if (candidates.length === 0) return;

    const validFiles = candidates.filter((f) => ACCEPTED_UPLOAD_MIME_TYPES.has(f.type));
    if (validFiles.length === 0) {
      onError('Please select JPEG, PNG, or WEBP image files.');
      return;
    }

    setUploading(true);
    onError(null);
    setLastCompressionNote(null);

    let uploadedCount = 0;
    let totalOriginalBytes = 0;
    let totalFinalBytes = 0;
    let anyCompressed = false;

    try {
      for (let i = 0; i < validFiles.length; i++) {
        const file = validFiles[i];

        setUploadState({
          stage: 'compressing',
          percent: 0,
          fileName: file.name,
          currentIndex: i + 1,
          totalFiles: validFiles.length,
        });

        // Step 1: Compress image on client side with real-time compression progress
        const compression = await compressImageForUpload(file, {
          profile,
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
          currentIndex: i + 1,
          totalFiles: validFiles.length,
        });

        // Guard: Ensure the file can never exceed Vercel's serverless function payload limit
        if (compression.file.size > 4 * 1024 * 1024) {
          throw new Error(
            `"${file.name}" could not be optimized below the 4 MB server limit. Please choose a smaller photo.`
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

        totalOriginalBytes += compression.originalSize;
        totalFinalBytes += compression.compressedSize;
        if (compression.isCompressed) anyCompressed = true;
        uploadedCount += 1;

        onImagesChange((prev) => {
          const hasOnlyPlaceholder =
            prev.length === 1 && prev[0].url === '/placeholder-artwork.svg';

          const newItem: ProductImageInput = {
            clientId: createClientId('uploaded'),
            url: data.url,
            altText: `${title || 'Artwork'} photo ${hasOnlyPlaceholder ? 1 : prev.length + 1}`,
            displayOrder: hasOnlyPlaceholder ? 0 : prev.length,
            isPrimary: hasOnlyPlaceholder || prev.length === 0,
          };

          return hasOnlyPlaceholder ? [newItem] : [...prev, newItem];
        });
      }

      if (uploadedCount > 0) {
        const savedPct =
          totalOriginalBytes > 0
            ? Math.max(
                0,
                Number((((totalOriginalBytes - totalFinalBytes) / totalOriginalBytes) * 100).toFixed(1))
              )
            : 0;
        const summary =
          anyCompressed && savedPct > 0
            ? `${formatFileSize(totalOriginalBytes)} → ${formatFileSize(totalFinalBytes)} (${savedPct}% saved)`
            : `${formatFileSize(totalFinalBytes)} (already optimal)`;

        setLastCompressionNote(summary);
        onSuccess(
          `${uploadedCount === 1 ? 'Photo' : `${uploadedCount} photos`} uploaded · ${summary}`
        );
      }
    } catch (err: unknown) {
      onError(formatUploadErrorMessage(err));
    } finally {
      setUploading(false);
      setUploadState(null);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      await processUploadFiles(files);
    }
    e.target.value = '';
  };

  const handleFileDropZoneDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!isFileDragOver) setIsFileDragOver(true);
  };

  const handleFileDropZoneDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsFileDragOver(false);
    }
  };

  const handleFileDropZoneDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    setIsFileDragOver(false);
    if (uploading) return;
    if (e.dataTransfer.files?.length) {
      await processUploadFiles(e.dataTransfer.files);
    }
  };

  const activeProfile = COMPRESSION_PROFILES[profile];

  return (
    <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
            Images ({images.length})
          </h2>
          {images.length > 1 && (
            <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">
              Drag the grip handle or use arrows to reorder. Top image is the gallery cover.
            </p>
          )}
        </div>

        <label
          htmlFor={fileInputId}
          className={`btn-secondary !min-h-[40px] text-xs py-1.5 px-3 flex items-center gap-1.5 transition-all shrink-0 ${
            uploading ? 'opacity-70 cursor-not-allowed pointer-events-none' : 'cursor-pointer'
          }`}
        >
          {uploading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8C6205] dark:text-[#E5C158]" />
          ) : (
            <Upload className="w-3.5 h-3.5" />
          )}
          <span>
            {uploadState
              ? `${uploadState.stage === 'compressing' ? 'Optimizing' : 'Uploading'} ${uploadState.percent}%`
              : 'Upload Photos'}
          </span>
          <input
            id={fileInputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileInputChange}
            disabled={uploading}
            className="sr-only"
          />
        </label>
      </div>

      {/* Compression Profile Selector + File Drop Zone */}
      <div
        onDragOver={handleFileDropZoneDragOver}
        onDragLeave={handleFileDropZoneDragLeave}
        onDrop={handleFileDropZoneDrop}
        className={`p-3 rounded-md border border-dashed transition-colors space-y-2 ${
          isFileDragOver
            ? 'border-[#9E7205] bg-[#F8EED3]/70 dark:bg-[#3A2B0A]/30 dark:border-[#B8860B]'
            : 'border-[#DEC99C] dark:border-neutral-700 bg-[#F5EFE0]/60 dark:bg-neutral-800/40'
        }`}
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <label
            htmlFor={profileSelectId}
            className="font-medium text-[#4A3E2D] dark:text-neutral-300 shrink-0"
          >
            Client Compression
          </label>
          <select
            id={profileSelectId}
            value={profile}
            disabled={uploading}
            onChange={(e) => setProfile(e.target.value as CompressionQualityProfile)}
            className="min-h-[32px] px-2 py-1 text-[11px] bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring max-w-[175px]"
          >
            <option value="art-gallery">Art Gallery (2560px · 92%)</option>
            <option value="ultra">Ultra Archival (3200px · 95%)</option>
            <option value="web">Standard Web (1920px · 85%)</option>
          </select>
        </div>
        <p className="text-[11px] text-[#7A694F] dark:text-neutral-400 leading-snug">
          {isFileDragOver
            ? 'Drop image files here to compress and upload...'
            : `${activeProfile.description} Drag & drop one or multiple files here.`}
        </p>
        {lastCompressionNote && !uploadState && (
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Last upload: {lastCompressionNote}
          </p>
        )}
      </div>

      {/* Real-time Loading & Progress Bar State */}
      {uploadState && (
        <div className="p-3 bg-[#F5EFE0] dark:bg-neutral-800/60 border border-[#DEC99C] dark:border-neutral-800 rounded-md space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#231C10] dark:text-neutral-100 flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 text-[#8C6205] dark:text-[#E5C158] animate-spin shrink-0" />
              <span>
                {uploadState.stage === 'compressing' ? 'Optimizing image' : 'Uploading'}
                {uploadState.totalFiles > 1
                  ? ` (${uploadState.currentIndex}/${uploadState.totalFiles})`
                  : '...'}
              </span>
            </span>
            <span className="font-mono font-semibold text-[#8C6205] dark:text-[#E5C158]">
              {uploadState.percent}%
            </span>
          </div>

          <div className="w-full bg-[#E8DAC0] dark:bg-neutral-700 h-2 rounded-full overflow-hidden">
            <div
              className="bg-[#9E7205] h-full rounded-full transition-all duration-150 ease-out"
              style={{ width: `${Math.max(4, uploadState.percent)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#7A694F] dark:text-neutral-400">
            <span className="truncate max-w-[200px]" title={uploadState.fileName}>
              {uploadState.fileName || 'Artwork image'}
            </span>
            {uploadState.stage === 'uploading' && uploadState.fileSizeKB ? (
              <span>{uploadState.fileSizeKB} KB</span>
            ) : null}
          </div>
        </div>
      )}

      {/* Live region for accessible reorder announcements */}
      <p role="status" aria-live="polite" className="sr-only">
        {reorderStatus}
      </p>

      {/* Reorderable Image List */}
      <ul ref={listRef} className="reorder-list relative space-y-3">
        {images.map((img, idx) => {
          const isDragged = draggingIndex === idx;
          const isKeyboardGrabbed = keyboardGrabbedId === img.clientId;
          const canReorder = images.length > 1;

          return (
            <li
              key={img.clientId}
              ref={(el) => {
                if (el) itemRefs.current.set(img.clientId, el);
                else itemRefs.current.delete(img.clientId);
              }}
              style={
                isDragged
                  ? {
                      transform: `translate3d(0, ${dragOffsetY}px, 0) scale(1.015)`,
                      zIndex: 30,
                      pointerEvents: 'none',
                    }
                  : undefined
              }
              className={`relative p-2.5 border rounded-md flex items-center gap-2 text-xs transition-shadow ${
                isDragged
                  ? 'bg-[#FFFDF8] dark:bg-neutral-800 border-[#B8860B] shadow-lg opacity-95'
                  : isKeyboardGrabbed
                    ? 'bg-[#F8EED3]/70 dark:bg-[#3A2B0A]/30 border-[#9E7205] shadow-md scale-[1.01]'
                    : 'bg-[#F5EFE0] dark:bg-neutral-800/60 border-[#DEC99C] dark:border-neutral-800'
              } [&:has(.reorder-handle:focus-visible)]:ring-2 [&:has(.reorder-handle:focus-visible)]:ring-[#B8860B]`}
            >
              {canReorder && (
                <button
                  ref={(el) => {
                    if (el) handleRefs.current.set(img.clientId, el);
                    else handleRefs.current.delete(img.clientId);
                  }}
                  type="button"
                  aria-label={`Reorder photo ${idx + 1} of ${images.length}${
                    idx === 0 ? ' (Primary Gallery Cover)' : ''
                  }`}
                  aria-pressed={isKeyboardGrabbed}
                  onPointerDown={(e) => handlePointerDownOnHandle(e, idx)}
                  onLostPointerCapture={handleLostPointerCapture}
                  onKeyDown={(e) => handleDragHandleKeyDown(e, img, idx)}
                  onBlur={() => {
                    if (!isMovingRef.current && keyboardGrabbedId === img.clientId) {
                      setKeyboardGrabbedId(null);
                      keyboardOriginalListRef.current = null;
                    }
                  }}
                  title="Drag to reorder (or press Space, then Arrow keys)"
                  className={`reorder-handle min-h-[36px] min-w-[28px] inline-flex items-center justify-center rounded-md transition-colors shrink-0 focus:outline-none ${
                    isKeyboardGrabbed
                      ? 'bg-[#9E7205] text-white'
                      : 'text-[#7A694F] dark:text-neutral-500 hover:text-[#231C10] dark:hover:text-neutral-200 hover:bg-[#E8DAC0]/70 dark:hover:bg-neutral-700/60 focus-visible:bg-[#E8DAC0]/70 dark:focus-visible:bg-neutral-700/60 focus-visible:text-[#231C10] dark:focus-visible:text-white'
                  }`}
                >
                  <GripVertical className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <div className="relative w-12 h-14 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-700 shrink-0 overflow-hidden rounded-md">
                <Image
                  src={img.url}
                  alt={img.altText || `${title || 'Artwork'} photo ${idx + 1}`}
                  fill
                  sizes="56px"
                  unoptimized={img.url.endsWith('.svg')}
                  className="object-cover"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <label htmlFor={`image-alt-${img.clientId}`} className="sr-only">
                  Alt text for image {idx + 1}
                </label>
                <input
                  id={`image-alt-${img.clientId}`}
                  type="text"
                  value={img.altText}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    onImagesChange((prev) =>
                      prev.map((item) =>
                        item.clientId === img.clientId ? { ...item, altText: nextVal } : item
                      )
                    );
                  }}
                  placeholder="Alt text description"
                  className="w-full min-h-[34px] px-2 py-1 text-xs border border-[#DEC99C] dark:border-neutral-700 rounded-md bg-[#FFFDF8] dark:bg-neutral-900 text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 focus-ring"
                />
                <div className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-medium ${
                      idx === 0
                        ? 'text-[#8C6205] dark:text-[#E5C158]'
                        : 'text-[#7A694F] dark:text-neutral-400'
                    }`}
                  >
                    {idx === 0 ? 'Primary Gallery Cover' : `Photo ${idx + 1}`}
                  </span>
                  {isKeyboardGrabbed && (
                    <span aria-hidden="true" className="text-[10px] text-[#8C6205] dark:text-[#E5C158]">
                      · Arrows move · Space drops · Esc cancels
                    </span>
                  )}
                </div>
              </div>

              {canReorder && (
                <div className="flex flex-col gap-0.5 shrink-0">
                  <button
                    ref={(el) => {
                      if (el) upButtonRefs.current.set(img.clientId, el);
                      else upButtonRefs.current.delete(img.clientId);
                    }}
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleButtonMove(img, idx, 'up')}
                    aria-label={`Move photo ${idx + 1} up`}
                    title="Move up"
                    className="h-6 w-6 inline-flex items-center justify-center rounded text-[#7A694F] dark:text-neutral-400 hover:text-[#8C6205] dark:hover:text-[#E5C158] hover:bg-[#E8DAC0]/70 dark:hover:bg-neutral-700/60 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-ring"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    ref={(el) => {
                      if (el) downButtonRefs.current.set(img.clientId, el);
                      else downButtonRefs.current.delete(img.clientId);
                    }}
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => handleButtonMove(img, idx, 'down')}
                    aria-label={`Move photo ${idx + 1} down`}
                    title="Move down"
                    className="h-6 w-6 inline-flex items-center justify-center rounded text-[#7A694F] dark:text-neutral-400 hover:text-[#8C6205] dark:hover:text-[#E5C158] hover:bg-[#E8DAC0]/70 dark:hover:bg-neutral-700/60 disabled:opacity-30 disabled:pointer-events-none transition-colors focus-ring"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {canReorder && (
                <button
                  type="button"
                  onClick={() => handleRemoveImage(img.clientId)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[#7A694F] dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors focus-ring shrink-0"
                  title="Remove image"
                  aria-label={`Remove image ${idx + 1}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

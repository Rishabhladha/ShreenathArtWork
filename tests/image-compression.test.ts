import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  COMPRESSION_PROFILES,
  formatFileSize,
  formatUploadErrorMessage,
  compressImageForUpload,
  type CompressionQualityProfile,
} from '../src/lib/image-compression';
import {
  ProductImagesField,
  reorderProductImages,
  type ProductImageInput,
} from '../src/components/admin/ProductImagesField';

describe('Image Compression Configuration & Profiles', () => {
  it('defines all required quality profiles with rigorous parameters', () => {
    const profiles: CompressionQualityProfile[] = ['art-gallery', 'ultra', 'web'];
    profiles.forEach((p) => {
      expect(COMPRESSION_PROFILES[p]).toBeDefined();
      expect(COMPRESSION_PROFILES[p].maxDimension).toBeGreaterThanOrEqual(1920);
      expect(COMPRESSION_PROFILES[p].quality).toBeGreaterThanOrEqual(0.85);
      expect(COMPRESSION_PROFILES[p].maxSizeMB).toBeLessThanOrEqual(4.0); // Never violate Vercel 4.5MB limit
    });
  });

  it('configures art-gallery profile for high-definition Pichwai rendering', () => {
    const profile = COMPRESSION_PROFILES['art-gallery'];
    expect(profile.maxDimension).toBe(2560);
    expect(profile.quality).toBe(0.92);
    expect(profile.maxSizeMB).toBe(3.5);
  });

  it('configures ultra profile for archival masterworks', () => {
    const profile = COMPRESSION_PROFILES['ultra'];
    expect(profile.maxDimension).toBe(3200);
    expect(profile.quality).toBe(0.95);
    expect(profile.maxSizeMB).toBe(3.8);
  });

  it('configures web profile as compact 1920px storage-efficient tier', () => {
    const profile = COMPRESSION_PROFILES['web'];
    expect(profile.maxDimension).toBe(1920);
    expect(profile.quality).toBe(0.85);
    expect(profile.maxSizeMB).toBe(1.0);
  });
});

describe('formatUploadErrorMessage', () => {
  it('translates 413 status / payload too large to user-friendly message', () => {
    const err = new Error('Request Entity Too Large (413)');
    const msg = formatUploadErrorMessage(err);
    expect(msg).toContain('server upload capacity');
  });

  it('translates JSON parsing / syntax errors cleanly', () => {
    const err = new Error("Unexpected token '<', <html>... is not valid JSON");
    const msg = formatUploadErrorMessage(err);
    expect(msg).toContain('server was unable to process the upload');
  });

  it('translates network failures gracefully', () => {
    const err = new Error('Failed to fetch');
    const msg = formatUploadErrorMessage(err);
    expect(msg).toContain('Network connection interrupted');
  });

  it('preserves clean descriptive errors', () => {
    const msg = formatUploadErrorMessage('Invalid file format selected');
    expect(msg).toBe('Invalid file format selected');
  });

  it('handles empty or unknown errors', () => {
    const msg = formatUploadErrorMessage(null);
    expect(msg).toBe('Image upload failed. Please try again.');
  });
});

describe('SVG bypass handling', () => {
  it('never rasterizes or degrades vector SVG images', async () => {
    const svgBlob = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'], {
      type: 'image/svg+xml',
    });
    const svgFile = new File([svgBlob], 'motif.svg', { type: 'image/svg+xml' });

    let progressReported = 0;
    const result = await compressImageForUpload(svgFile, {
      onProgress: (p) => {
        progressReported = p;
      },
    });

    expect(result.isCompressed).toBe(false);
    expect(result.file.name).toBe('motif.svg');
    expect(result.compressionRatio).toBe(0);
    expect(progressReported).toBe(100);
  });
});

describe('formatFileSize', () => {
  it('formats bytes into KB and MB cleanly', () => {
    expect(formatFileSize(0)).toBe('0 KB');
    expect(formatFileSize(512 * 1024)).toBe('512 KB');
    expect(formatFileSize(3.5 * 1024 * 1024)).toBe('3.50 MB');
  });
});

describe('Client-side canvas compression behavior', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function installCanvasMock({
    sourceWidth,
    sourceHeight,
    blobSizeForCall,
    webpReturnsPng = false,
  }: {
    sourceWidth: number;
    sourceHeight: number;
    blobSizeForCall: (mime: string, quality: number, width: number, height: number) => number;
    webpReturnsPng?: boolean;
  }) {
    const allocatedCanvases: Array<{ width: number; height: number }> = [];

    vi.stubGlobal('createImageBitmap', async () => ({
      width: sourceWidth,
      height: sourceHeight,
      close: vi.fn(),
    }));

    vi.stubGlobal('document', {
      createElement: (tag: string) => {
        if (tag !== 'canvas') throw new Error(`Unexpected element: ${tag}`);
        const canvas = {
          _width: 0,
          _height: 0,
          get width() {
            return this._width;
          },
          set width(v: number) {
            this._width = v;
            if (v > 0 && this._height > 0) {
              allocatedCanvases.push({ width: v, height: this._height });
            }
          },
          get height() {
            return this._height;
          },
          set height(v: number) {
            this._height = v;
            if (this._width > 0 && v > 0) {
              allocatedCanvases.push({ width: this._width, height: v });
            }
          },
          getContext: () => ({
            imageSmoothingEnabled: false,
            imageSmoothingQuality: 'low',
            fillStyle: '',
            fillRect: vi.fn(),
            drawImage: vi.fn(),
          }),
          toBlob: (cb: (b: Blob | null) => void, mime = 'image/png', quality = 0.92) => {
            const actualMime = webpReturnsPng && mime === 'image/webp' ? 'image/png' : mime;
            const size = blobSizeForCall(actualMime, quality, canvas._width, canvas._height);
            const blob = new Blob([new Uint8Array(size)], { type: actualMime });
            cb(blob);
          },
        };
        return canvas;
      },
    });

    return { allocatedCanvases };
  }

  it('downscales large 48MP photos safely within canvas pixel limits and saves storage', async () => {
    const { allocatedCanvases } = installCanvasMock({
      sourceWidth: 8064,
      sourceHeight: 6048,
      blobSizeForCall: () => 650 * 1024,
    });

    const largePhoto = new File([new Uint8Array(10 * 1024 * 1024)], 'pichwai-raw.jpg', {
      type: 'image/jpeg',
    });

    const result = await compressImageForUpload(largePhoto, { profile: 'art-gallery' });

    expect(result.isCompressed).toBe(true);
    expect(result.file.type).toBe('image/webp');
    expect(result.file.name).toBe('pichwai-raw.webp');
    expect(result.width).toBe(2560);
    expect(result.height).toBe(1920);
    expect(result.compressedSize).toBe(650 * 1024);
    expect(result.compressionRatio).toBeGreaterThan(90);

    // Every intermediate canvas stays safely under Safari's 16.7MP limit
    for (const c of allocatedCanvases) {
      expect(c.width * c.height).toBeLessThanOrEqual(16_000_000);
    }
  });

  it('falls back cleanly to JPEG with .jpg extension if WebP canvas encoding returns PNG', async () => {
    installCanvasMock({
      sourceWidth: 3000,
      sourceHeight: 4000,
      webpReturnsPng: true,
      blobSizeForCall: (mime) => (mime === 'image/jpeg' ? 820 * 1024 : 7 * 1024 * 1024),
    });

    const input = new File([new Uint8Array(5 * 1024 * 1024)], 'temple-art.png', {
      type: 'image/png',
    });

    const result = await compressImageForUpload(input, { profile: 'art-gallery' });

    expect(result.isCompressed).toBe(true);
    expect(result.file.type).toBe('image/jpeg');
    expect(result.file.name).toBe('temple-art.jpg');
    expect(result.compressedSize).toBe(820 * 1024);
  });

  it('keeps the original small optimized file if re-encoding would bloat its size', async () => {
    installCanvasMock({
      sourceWidth: 1400,
      sourceHeight: 1800,
      blobSizeForCall: () => 410 * 1024, // Re-encoding inflated 180KB -> 410KB
    });

    const alreadyCompact = new File([new Uint8Array(180 * 1024)], 'compact-art.jpg', {
      type: 'image/jpeg',
    });

    const result = await compressImageForUpload(alreadyCompact, { profile: 'art-gallery' });

    expect(result.isCompressed).toBe(false);
    expect(result.file).toBe(alreadyCompact);
    expect(result.compressedSize).toBe(180 * 1024);
  });

  it('steps down quality and dimensions if needed to stay under maxSizeMB', async () => {
    installCanvasMock({
      sourceWidth: 4000,
      sourceHeight: 4000,
      blobSizeForCall: (_mime, quality, width) => {
        if (width > 2048) return 4.2 * 1024 * 1024;
        return quality <= 0.85 ? 1.8 * 1024 * 1024 : 3.9 * 1024 * 1024;
      },
    });

    const densePhoto = new File([new Uint8Array(9 * 1024 * 1024)], 'gold-foil.png', {
      type: 'image/png',
    });

    const result = await compressImageForUpload(densePhoto, { profile: 'art-gallery' });

    expect(result.isCompressed).toBe(true);
    expect(result.width).toBe(2048);
    expect(result.compressedSize).toBeLessThanOrEqual(3.5 * 1024 * 1024);
  });

  it('uses the compact web tier by default and compresses oversized raw inputs (25MB+) without an input size cap', async () => {
    installCanvasMock({
      sourceWidth: 6000,
      sourceHeight: 4000,
      blobSizeForCall: (_mime, quality, width) => {
        if (width > 1600) return 1.3 * 1024 * 1024;
        return quality <= 0.80 ? 480 * 1024 : 1.1 * 1024 * 1024;
      },
    });

    const raw25MB = new File([new Uint8Array(25 * 1024 * 1024)], 'sanctum-raw.jpg', {
      type: 'image/jpeg',
    });

    const result = await compressImageForUpload(raw25MB);

    expect(result.isCompressed).toBe(true);
    expect(result.file.type).toBe('image/webp');
    expect(result.width).toBe(1600);
    expect(result.compressedSize).toBeLessThanOrEqual(1.0 * 1024 * 1024);
    expect(result.compressionRatio).toBeGreaterThan(95);
  });
});

describe('ProductImagesField drag-and-drop reordering', () => {
  const sampleImages: ProductImageInput[] = [
    { clientId: 'a', url: '/img-1.webp', altText: 'Front', displayOrder: 0, isPrimary: true },
    { clientId: 'b', url: '/img-2.webp', altText: 'Detail', displayOrder: 1, isPrimary: false },
    { clientId: 'c', url: '/img-3.webp', altText: 'Frame', displayOrder: 2, isPrimary: false },
  ];

  it('moves the last image to the top and updates primary cover + displayOrder', () => {
    const moved = reorderProductImages(sampleImages, 2, 0);
    expect(moved.map((i) => i.clientId)).toEqual(['c', 'a', 'b']);
    expect(moved.map((i) => i.displayOrder)).toEqual([0, 1, 2]);
    expect(moved.map((i) => i.isPrimary)).toEqual([true, false, false]);
  });

  it('moves the primary image to the end and promotes the next image to primary', () => {
    const moved = reorderProductImages(sampleImages, 0, 2);
    expect(moved.map((i) => i.clientId)).toEqual(['b', 'c', 'a']);
    expect(moved.map((i) => i.displayOrder)).toEqual([0, 1, 2]);
    expect(moved.map((i) => i.isPrimary)).toEqual([true, false, false]);
  });

  it('ignores invalid or no-op moves', () => {
    expect(reorderProductImages(sampleImages, 1, 1)).toBe(sampleImages);
    expect(reorderProductImages(sampleImages, -1, 1)).toBe(sampleImages);
    expect(reorderProductImages(sampleImages, 0, 5)).toBe(sampleImages);
  });

  it('renders multi-upload input without compression preset selector and includes reorder handles/buttons', () => {
    const html = renderToStaticMarkup(
      React.createElement(ProductImagesField, {
        title: 'Shreenathji Pichwai',
        images: sampleImages,
        onImagesChange: vi.fn(),
        onError: vi.fn(),
        onSuccess: vi.fn(),
      })
    );

    expect(html).toContain('multiple=""');
    expect(html).not.toContain('Client Compression');
    expect(html).not.toContain('Art Gallery (2560px');
    expect(html).not.toContain('Crisp 2560px resolution');
    expect(html).toContain('reorder-handle');
    expect(html).toContain('Reorder photo 1 of 3 (Primary Gallery Cover)');
    expect(html).toContain('Move photo 2 up');
    expect(html).toContain('Move photo 2 down');
    expect(html).toContain('Primary Gallery Cover');
  });
});

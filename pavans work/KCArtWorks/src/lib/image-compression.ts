/**
 * High-Fidelity Image Compression & Upload Utility
 *
 * Designed specifically for high-resolution devotional artwork and Pichwai paintings:
 * - Multi-step mipmapped Canvas downscaling preserves micro-details, stone textures, and gold foil
 * - QHD/Retina default max resolution (2560px) allows pinch-to-zoom without blurriness
 * - High-fidelity WebP encoding (0.92 default quality) avoids muddy artifacts and smearing
 * - Adaptive multi-tier quality fallback (0.92 -> 0.88 -> 0.85) ensures files stay safely under 3.5MB
 * - Completely zero external runtime dependencies (native HTML5 Canvas & createImageBitmap)
 * - Automatic EXIF camera orientation correction
 * - User-friendly error messaging for uploads
 */

export type CompressionQualityProfile = 'art-gallery' | 'ultra' | 'web';

export interface CompressionProfileConfig {
  name: string;
  description: string;
  maxDimension: number;
  quality: number;
  maxSizeMB: number;
}

export const COMPRESSION_PROFILES: Record<CompressionQualityProfile, CompressionProfileConfig> = {
  'art-gallery': {
    name: 'Art Gallery High-Def',
    description: 'Crisp 2560px resolution with 92% WebP quality. Ideal for Pichwai, gold foil, and fine brushwork.',
    maxDimension: 2560,
    quality: 0.92,
    maxSizeMB: 3.5,
  },
  'ultra': {
    name: 'Ultra Archival',
    description: '3200px max resolution with 95% WebP quality. Highest fidelity for detailed masterworks.',
    maxDimension: 3200,
    quality: 0.95,
    maxSizeMB: 3.8,
  },
  'web': {
    name: 'Standard Web',
    description: '1920px resolution with 85% WebP quality. Compact file size for fast loading and maximum storage efficiency.',
    maxDimension: 1920,
    quality: 0.85,
    maxSizeMB: 1.0,
  },
};

export interface CompressionOptions {
  profile?: CompressionQualityProfile;
  maxSizeMB?: number;
  maxWidthOrHeight?: number;
  quality?: number;
  onProgress?: (progress: number) => void;
}

export interface CompressionResult {
  file: File;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number; // Percentage saved, e.g. 78.4%
  isCompressed: boolean;
  width?: number;
  height?: number;
  qualityUsed?: number;
}

/**
 * Loads an image into a drawable ImageBitmap or HTMLImageElement with EXIF orientation correction.
 */
async function loadImageSource(
  file: File
): Promise<{ source: ImageBitmap | HTMLImageElement; width: number; height: number; cleanup: () => void }> {
  // Option 1: createImageBitmap (Modern browsers, handles EXIF orientation natively)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => {
          if (typeof bitmap.close === 'function') {
            bitmap.close();
          }
        },
      };
    } catch {
      // Fall through to HTMLImageElement on decode issue
    }
  }

  // Option 2: HTMLImageElement via object URL
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Failed to decode image file. Please verify the image is not corrupted.'));
    };

    img.src = objectUrl;
  });
}

const MAX_SAFE_CANVAS_PIXELS = 16_000_000; // Stay safely under Safari's 16.7MP canvas limit
const SERVER_ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Formats a byte count as a human-readable string (e.g. "420 KB" or "3.4 MB").
 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function createConfiguredCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    throw new Error('Canvas context could not be created');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}

function releaseCanvas(canvas: HTMLCanvasElement): void {
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Multi-step stepped downscaling (simulates mipmapped / Lanczos interpolation).
 *
 * When downscaling an image by more than 2x (e.g. 6000px down to 2560px), a single-pass
 * canvas drawImage discards pixel frequencies and creates significant blur and aliasing.
 * Halving the dimensions in steps preserves edge contrast, stone textures, and gold shimmer.
 * Avoids allocating a 1:1 full-resolution intermediate canvas so 48MP+ mobile photos stay
 * safely within mobile browser canvas memory limits.
 */
function renderSteppedCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetWidth: number,
  targetHeight: number
): HTMLCanvasElement {
  // If target is same size as source, render directly
  if (sourceWidth === targetWidth && sourceHeight === targetHeight) {
    const { canvas, ctx } = createConfiguredCanvas(targetWidth, targetHeight);
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
    return canvas;
  }

  // If reduction is small (less than 2x) and fits safe canvas pixel limits, a single high-quality draw is optimal
  if (
    sourceWidth <= targetWidth * 2 &&
    sourceHeight <= targetHeight * 2 &&
    targetWidth * targetHeight <= MAX_SAFE_CANVAS_PIXELS
  ) {
    const { canvas, ctx } = createConfiguredCanvas(targetWidth, targetHeight);
    ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
    return canvas;
  }

  // Start directly at the first halved step (or safe pixel bound) without copying 1:1 into a giant canvas
  let curWidth = Math.max(targetWidth, Math.round(sourceWidth / 2));
  let curHeight = Math.max(targetHeight, Math.round(sourceHeight / 2));

  if (curWidth * curHeight > MAX_SAFE_CANVAS_PIXELS) {
    const scale = Math.sqrt(MAX_SAFE_CANVAS_PIXELS / (curWidth * curHeight));
    curWidth = Math.max(targetWidth, Math.floor(curWidth * scale));
    curHeight = Math.max(targetHeight, Math.floor(curHeight * scale));
  }

  const firstStep = createConfiguredCanvas(curWidth, curHeight);
  let curCanvas = firstStep.canvas;
  firstStep.ctx.drawImage(source, 0, 0, curWidth, curHeight);

  while (curWidth > targetWidth * 2 || curHeight > targetHeight * 2) {
    const nextWidth = Math.max(targetWidth, Math.round(curWidth / 2));
    const nextHeight = Math.max(targetHeight, Math.round(curHeight / 2));
    const { canvas: nextCanvas, ctx: nextCtx } = createConfiguredCanvas(nextWidth, nextHeight);
    nextCtx.drawImage(curCanvas, 0, 0, nextWidth, nextHeight);

    releaseCanvas(curCanvas);
    curCanvas = nextCanvas;
    curWidth = nextWidth;
    curHeight = nextHeight;
  }

  if (curWidth !== targetWidth || curHeight !== targetHeight) {
    const { canvas: finalCanvas, ctx: finalCtx } = createConfiguredCanvas(targetWidth, targetHeight);
    finalCtx.drawImage(curCanvas, 0, 0, targetWidth, targetHeight);
    releaseCanvas(curCanvas);
    return finalCanvas;
  }

  return curCanvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality));
}

function prepareJpegCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const jpegCanvas = document.createElement('canvas');
  jpegCanvas.width = sourceCanvas.width;
  jpegCanvas.height = sourceCanvas.height;
  const ctx = jpegCanvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Canvas context could not be created');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, jpegCanvas.width, jpegCanvas.height);
  ctx.drawImage(sourceCanvas, 0, 0);
  return jpegCanvas;
}

function calculateAspectFitDimensions(
  originalWidth: number,
  originalHeight: number,
  maxDimension: number
): { width: number; height: number } {
  let width = originalWidth;
  let height = originalHeight;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxDimension) / width));
      width = maxDimension;
    } else {
      width = Math.max(1, Math.round((width * maxDimension) / height));
      height = maxDimension;
    }
  }
  return { width, height };
}

/**
 * Core native Canvas compression with stepped downscaling and adaptive quality.
 */
async function compressWithNativeCanvas(
  file: File,
  options?: CompressionOptions
): Promise<{
  file: File;
  width: number;
  height: number;
  qualityUsed: number;
  usedOriginal: boolean;
}> {
  options?.onProgress?.(15);

  const profile = options?.profile || 'web';
  const profileDefaults = COMPRESSION_PROFILES[profile] || COMPRESSION_PROFILES['web'];

  const maxDimension = options?.maxWidthOrHeight ?? profileDefaults.maxDimension;
  const initialQuality = options?.quality ?? profileDefaults.quality;
  const maxSizeBytes = (options?.maxSizeMB ?? profileDefaults.maxSizeMB) * 1024 * 1024;

  const { source, width: originalWidth, height: originalHeight, cleanup } = await loadImageSource(file);

  let activeCanvas: HTMLCanvasElement | null = null;
  let jpegFallbackCanvas: HTMLCanvasElement | null = null;

  try {
    options?.onProgress?.(35);

    const initialTarget = calculateAspectFitDimensions(originalWidth, originalHeight, maxDimension);
    let targetWidth = initialTarget.width;
    let targetHeight = initialTarget.height;

    // Render using multi-step stepped downscaling for exceptional clarity
    activeCanvas = renderSteppedCanvas(source, originalWidth, originalHeight, targetWidth, targetHeight);

    options?.onProgress?.(65);

    // Initial high-quality WebP encoding
    let currentQuality = initialQuality;
    let encodeMimeType: 'image/webp' | 'image/jpeg' = 'image/webp';
    let encodeTargetCanvas: HTMLCanvasElement = activeCanvas;

    let blob = await canvasToBlob(encodeTargetCanvas, 'image/webp', currentQuality);

    // Note: Per HTML spec, browsers without WebP canvas encoding return 'image/png' instead of null.
    // If WebP was not produced, fall back to JPEG with white alpha background rather than huge lossless PNG.
    if (!blob || blob.type !== 'image/webp') {
      encodeMimeType = 'image/jpeg';
      jpegFallbackCanvas = prepareJpegCanvas(activeCanvas);
      encodeTargetCanvas = jpegFallbackCanvas;
      blob = await canvasToBlob(encodeTargetCanvas, 'image/jpeg', currentQuality);
    }

    if (!blob) {
      throw new Error('Failed to encode image from canvas');
    }

    // Adaptive graceful tiering: If the blob exceeds the storage budget,
    // step down quality gently instead of plummeting straight to low quality.
    if (blob.size > maxSizeBytes) {
      const fallbackQualities = [0.88, 0.85, 0.82, 0.78, 0.75, 0.70];
      for (const q of fallbackQualities) {
        if (q >= currentQuality) continue;
        const candidateBlob = await canvasToBlob(encodeTargetCanvas, encodeMimeType, q);
        if (candidateBlob && candidateBlob.type === encodeMimeType) {
          blob = candidateBlob;
          currentQuality = q;
          if (candidateBlob.size <= maxSizeBytes) {
            break;
          }
        }
      }
    }

    // Dimension step-down fallback for ultra-dense / noisy high-resolution uploads that still exceed budget
    if (blob.size > maxSizeBytes) {
      for (const capDim of [2048, 1600, 1280]) {
        if (targetWidth <= capDim && targetHeight <= capDim) continue;
        const steppedDims = calculateAspectFitDimensions(targetWidth, targetHeight, capDim);
        const downscaled = renderSteppedCanvas(
          activeCanvas,
          targetWidth,
          targetHeight,
          steppedDims.width,
          steppedDims.height
        );
        releaseCanvas(activeCanvas);
        activeCanvas = downscaled;
        targetWidth = steppedDims.width;
        targetHeight = steppedDims.height;

        if (jpegFallbackCanvas) {
          releaseCanvas(jpegFallbackCanvas);
          jpegFallbackCanvas = prepareJpegCanvas(activeCanvas);
          encodeTargetCanvas = jpegFallbackCanvas;
        } else {
          encodeTargetCanvas = activeCanvas;
        }

        for (const q of [0.85, 0.80, 0.75, 0.70]) {
          const candidateBlob = await canvasToBlob(encodeTargetCanvas, encodeMimeType, q);
          if (candidateBlob && candidateBlob.type === encodeMimeType) {
            blob = candidateBlob;
            currentQuality = q;
            if (candidateBlob.size <= maxSizeBytes) {
              break;
            }
          }
        }
        if (blob.size <= maxSizeBytes) {
          break;
        }
      }
    }

    options?.onProgress?.(100);

    // Avoid inflating already-optimized web images (e.g. a small 180KB JPEG becoming 320KB WebP)
    const isWithinDimensions = originalWidth <= maxDimension && originalHeight <= maxDimension;
    const isWithinSizeBudget = file.size <= maxSizeBytes;
    const isAlreadyAcceptedFormat = SERVER_ACCEPTED_MIME_TYPES.has(file.type);
    if (
      isAlreadyAcceptedFormat &&
      isWithinDimensions &&
      isWithinSizeBudget &&
      blob.size >= file.size
    ) {
      return {
        file,
        width: originalWidth,
        height: originalHeight,
        qualityUsed: 1,
        usedOriginal: true,
      };
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'artwork';
    const extension =
      blob.type === 'image/webp'
        ? '.webp'
        : blob.type === 'image/png'
          ? '.png'
          : '.jpg';
    const finalFileName = `${baseName}${extension}`;

    const compressedFile = new File([blob], finalFileName, {
      type: blob.type,
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      width: targetWidth,
      height: targetHeight,
      qualityUsed: currentQuality,
      usedOriginal: false,
    };
  } finally {
    if (jpegFallbackCanvas) releaseCanvas(jpegFallbackCanvas);
    if (activeCanvas) releaseCanvas(activeCanvas);
    cleanup();
  }
}

/**
 * Compresses an image file in the browser before uploading.
 * Preserves fine artwork details while keeping the file under the server payload limits.
 */
export async function compressImageForUpload(
  file: File,
  options?: CompressionOptions
): Promise<CompressionResult> {
  const originalSize = file.size;

  // Never rasterize vector SVG graphics
  if (file.type === 'image/svg+xml') {
    options?.onProgress?.(100);
    return {
      file,
      originalSize,
      compressedSize: originalSize,
      compressionRatio: 0,
      isCompressed: false,
    };
  }

  try {
    const {
      file: compressedFile,
      width,
      height,
      qualityUsed,
      usedOriginal,
    } = await compressWithNativeCanvas(file, options);
    const compressedSize = compressedFile.size;
    const compressionRatio =
      originalSize > 0
        ? Number((((originalSize - compressedSize) / originalSize) * 100).toFixed(1))
        : 0;

    return {
      file: compressedFile,
      originalSize,
      compressedSize,
      compressionRatio: Math.max(0, compressionRatio),
      isCompressed: !usedOriginal,
      width,
      height,
      qualityUsed,
    };
  } catch (err) {
    console.warn('Image compression encountered an issue:', err);

    // If an image is large (> 4MB) and could not be compressed, do NOT fall back to uploading
    // the raw file because Vercel Serverless Functions reject bodies > 4.5MB with 413 Content Too Large
    if (file.size > 4 * 1024 * 1024) {
      throw new Error(
        'The image could not be processed for upload. Please try a different photo or format.'
      );
    }

    return {
      file,
      originalSize,
      compressedSize: originalSize,
      compressionRatio: 0,
      isCompressed: false,
    };
  }
}

/**
 * User-friendly error translator.
 * Cleans developer syntax errors (e.g. "Unexpected token 'R'...") into human-readable notices.
 */
export function formatUploadErrorMessage(rawError: unknown): string {
  if (!rawError) return 'Image upload failed. Please try again.';

  const message = rawError instanceof Error ? rawError.message : String(rawError);

  if (
    message.includes('413') ||
    message.includes('PAYLOAD_TOO_LARGE') ||
    message.includes('Too Large') ||
    message.includes('too large') ||
    message.includes('Entity Too Large')
  ) {
    return 'The image exceeds the server upload capacity. Please select a different image.';
  }

  if (
    message.includes('Unexpected token') ||
    message.includes('JSON') ||
    message.includes('SyntaxError')
  ) {
    return 'The server was unable to process the upload. Please try again or select another image.';
  }

  if (message.includes('Network') || message.includes('Failed to fetch')) {
    return 'Network connection interrupted during upload. Please check your internet connection.';
  }

  return message;
}

/**
 * Uploads a FormData payload via XMLHttpRequest with real-time progress tracking
 * and human-friendly error handling.
 */
export function uploadFileWithProgress(
  url: string,
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<{ success: boolean; url: string; error?: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url, true);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        const percent = Math.round((e.loaded / e.total) * 100);
        onProgress(Math.min(100, Math.max(0, percent)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          resolve(data);
        } catch {
          resolve({ success: true, url: '' });
        }
      } else {
        if (xhr.status === 413) {
          reject(new Error('The uploaded file was too large for the server.'));
          return;
        }

        try {
          const errorData = JSON.parse(xhr.responseText);
          reject(new Error(errorData.error || `Upload failed with status ${xhr.status}`));
        } catch {
          reject(new Error(`Server returned status ${xhr.status}. Please try again.`));
        }
      }
    };

    xhr.onerror = () => reject(new Error('Network connection error during upload. Please check your connection.'));
    xhr.ontimeout = () => reject(new Error('Upload request timed out. Please try again.'));

    xhr.send(formData);
  });
}

import { getCloudflareContext } from '@opennextjs/cloudflare';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const R2_FOLDER = 'artworks';
const DEFAULT_R2_PUBLIC_URL = 'https://media.kcarts.in';
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface R2BucketLike {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array | string | ReadableStream,
    options?: {
      httpMetadata?: {
        contentType?: string;
        cacheControl?: string;
      };
    }
  ): Promise<unknown>;
}

interface CloudflareEnvLike {
  R2_BUCKET?: R2BucketLike;
  R2_PUBLIC_URL?: string;
}

async function resolveR2Context(): Promise<CloudflareEnvLike | null> {
  try {
    const ctx = await getCloudflareContext({ async: true });
    return (ctx?.env as CloudflareEnvLike | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function uploadImage(file: File): Promise<{ url: string }> {
  if (file.size <= 0) {
    throw new Error('Uploaded file is empty.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image exceeds maximum upload size of 4 MB.');
  }

  const cleanName = path.basename(file.name).replace(/[^a-zA-Z0-9.-]/g, '_');
  const lowerName = cleanName.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    throw new Error('Unsupported image format.');
  }
  if (!file.type || !ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error('Unsupported image MIME type.');
  }

  const uniquePrefix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const filename = `${uniquePrefix}-${cleanName}`;
  const objectKey = `${R2_FOLDER}/${filename}`;

  const cfEnv = await resolveR2Context();
  if (cfEnv?.R2_BUCKET) {
    const bytes = await file.arrayBuffer();
    await cfEnv.R2_BUCKET.put(objectKey, bytes, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: 'public, max-age=31536000, immutable',
      },
    });
    const baseUrl = (
      cfEnv.R2_PUBLIC_URL ||
      process.env.R2_PUBLIC_URL ||
      DEFAULT_R2_PUBLIC_URL
    ).replace(/\/+$/, '');
    return { url: `${baseUrl}/${objectKey}` };
  }

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_LOCAL_UPLOADS !== 'true') {
    throw new Error('R2_BUCKET binding must be configured in production for image uploads.');
  }

  // Local fallback: save to public/uploads
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const filepath = path.join(uploadsDir, filename);

  fs.writeFileSync(filepath, buffer);
  return { url: `/uploads/${filename}` };
}

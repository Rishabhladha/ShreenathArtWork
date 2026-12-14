import { put } from '@vercel/blob';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
const BLOB_FOLDER = 'artworks';
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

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

  // Check if Vercel Blob token is configured
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`${BLOB_FOLDER}/${filename}`, file, {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: file.type,
    });
    return { url: blob.url };
  }

  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_LOCAL_UPLOADS !== 'true') {
    throw new Error('BLOB_READ_WRITE_TOKEN must be configured in production for image uploads.');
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

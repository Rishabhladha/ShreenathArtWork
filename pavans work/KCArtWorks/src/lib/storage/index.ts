import { put } from '@vercel/blob';
import fs from 'fs';
import path from 'path';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export async function uploadImage(file: File): Promise<{ url: string }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image exceeds maximum upload size of 4 MB.');
  }
  const cleanName = path.basename(file.name).replace(/[^a-zA-Z0-9.-]/g, '_');
  const filename = `${Date.now()}-${cleanName}`;

  // Check if Vercel Blob token is configured
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`artworks/${filename}`, file, {
      access: 'public',
      contentType: file.type || 'image/webp',
    });
    return { url: blob.url };
  }

  // Local fallback: save to public/uploads
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const lowerName = cleanName.toLowerCase();
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
  if (!allowedExtensions.some((ext) => lowerName.endsWith(ext))) {
    throw new Error('Unsupported image format.');
  }

  const filepath = path.join(uploadsDir, filename);

  fs.writeFileSync(filepath, buffer);
  return { url: `/uploads/${filename}` };
}

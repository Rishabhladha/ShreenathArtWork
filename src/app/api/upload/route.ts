import { NextResponse } from 'next/server';
import { requireAdminSession } from '@/lib/auth';
import { uploadImage } from '@/lib/storage';
import { checkRateLimit } from '@/lib/rate-limit';

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB

const ALLOWED_FORMATS: Record<
  string,
  { extensions: string[]; matchesMagicBytes: (bytes: Uint8Array) => boolean }
> = {
  'image/jpeg': {
    extensions: ['.jpg', '.jpeg'],
    matchesMagicBytes: (bytes) =>
      bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  },
  'image/png': {
    extensions: ['.png'],
    matchesMagicBytes: (bytes) =>
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a,
  },
  'image/webp': {
    extensions: ['.webp'],
    matchesMagicBytes: (bytes) =>
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50,
  },
};

export async function POST(req: Request) {
  try {
    const session = await requireAdminSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rateCheck = await checkRateLimit(`admin-upload:${session.user.id}`, 30, 60);
    if (!rateCheck.success) {
      return NextResponse.json(
        { error: 'Too many upload requests. Please try again shortly.' },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (file.size <= 0) {
      return NextResponse.json({ error: 'Uploaded file is empty.' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Image exceeds the 4 MB server upload limit.' },
        { status: 413 }
      );
    }

    const format = ALLOWED_FORMATS[file.type];
    const fileName = file.name.toLowerCase();
    const hasValidExtension = Boolean(
      format && format.extensions.some((ext) => fileName.endsWith(ext))
    );

    if (!format || !hasValidExtension) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, and WEBP raster image formats (.jpg, .jpeg, .png, .webp) are accepted.' },
        { status: 400 }
      );
    }

    const headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    if (!format.matchesMagicBytes(headerBytes)) {
      return NextResponse.json(
        { error: 'File contents do not match the declared JPEG, PNG, or WEBP image format.' },
        { status: 400 }
      );
    }

    // Process and store the image (optimized on the client before arrival)
    const result = await uploadImage(file);
    return NextResponse.json({ success: true, url: result.url });
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: 'Failed to upload image' }, { status: 500 });
  }
}

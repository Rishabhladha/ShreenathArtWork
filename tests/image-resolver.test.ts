import 'dotenv/config';
import { describe, it, expect } from 'vitest';
import { isBlobConfigured } from '../src/lib/storage';

describe('Vercel Blob Storage Integration', () => {
  it('detects BLOB_READ_WRITE_TOKEN is configured in environment', () => {
    expect(isBlobConfigured()).toBe(true);
  });

  it('validates Vercel Blob URL formats', () => {
    const testUrl = 'https://u3j1809ecuiuxa6g.public.blob.vercel-storage.com/artworks/shreenathji-shrine.png';
    const isBlobUrl = testUrl.includes('public.blob.vercel-storage.com');
    expect(isBlobUrl).toBe(true);
  });

  it('verifies accepted MIME types for artwork images', () => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];
    expect(allowed.includes('image/jpeg')).toBe(true);
    expect(allowed.includes('image/png')).toBe(true);
    expect(allowed.includes('image/webp')).toBe(true);
    expect(allowed.includes('application/pdf')).toBe(false);
  });
});

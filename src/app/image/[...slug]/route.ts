import { NextResponse } from 'next/server';

interface RouteProps {
  params: Promise<{ slug: string[] }>;
}

/**
 * Backend Image Resolver for /image/:path*
 * Permanently redirects requests to the Vercel Blob CDN with immutable caching.
 */
export async function GET(req: Request, { params }: RouteProps) {
  const { slug } = await params;
  const filename = slug.join('/');

  const blobUrl = `https://u3j1809ecuiuxa6g.public.blob.vercel-storage.com/artworks/${filename}`;
  return NextResponse.redirect(blobUrl, {
    status: 308,
    headers: {
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

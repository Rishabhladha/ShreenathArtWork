import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

interface RouteProps {
  params: Promise<{ identifier: string }>;
}

/**
 * Backend Image Resolver API:
 * Given a product slug, product ID, or image ID, checks the database
 * and returns the exact Vercel Blob URL(s).
 */
export async function GET(req: Request, { params }: RouteProps) {
  const { identifier } = await params;

  try {
    // 1. Check if identifier is a product ID or slug
    const product = await prisma.product.findFirst({
      where: {
        OR: [{ id: identifier }, { slug: identifier }],
      },
      include: {
        images: { orderBy: { displayOrder: 'asc' } },
      },
    });

    if (product && product.images.length > 0) {
      const primaryImage = product.images.find((img) => img.isPrimary) || product.images[0];
      return NextResponse.json({
        success: true,
        productId: product.id,
        productSlug: product.slug,
        title: product.title,
        primaryUrl: primaryImage.url,
        images: product.images.map((img) => ({
          id: img.id,
          url: img.url,
          altText: img.altText,
          isPrimary: img.isPrimary,
        })),
      });
    }

    // 2. Check if identifier is a ProductImage ID
    const singleImage = await prisma.productImage.findUnique({
      where: { id: identifier },
    });

    if (singleImage) {
      return NextResponse.json({
        success: true,
        imageUrl: singleImage.url,
        altText: singleImage.altText,
      });
    }

    return NextResponse.json({ error: 'Image or Product not found in database' }, { status: 404 });
  } catch (error) {
    console.error('Failed to resolve image from database:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

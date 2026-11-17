import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get('q')?.trim() || '';

    if (!query || query.length < 2) {
      return NextResponse.json({ results: [], query });
    }

    const products = await prisma.product.findMany({
      where: {
        status: 'ACTIVE',
        OR: [
          { title: { contains: query, mode: 'insensitive' } },
          { description: { contains: query, mode: 'insensitive' } },
          { tags: { contains: query, mode: 'insensitive' } },
          { category: { name: { contains: query, mode: 'insensitive' } } },
        ],
      },
      take: 8,
      include: {
        category: true,
        images: {
          orderBy: { displayOrder: 'asc' },
          take: 1,
        },
        variants: {
          take: 1,
        },
      },
    });

    const results = products.map((p) => {
      const primaryVariant = p.variants[0];
      return {
        id: p.id,
        title: p.title,
        slug: p.slug,
        image: p.images[0]?.url || '/placeholder-artwork.svg',
        category: p.category?.name || 'Devotional Art',
        price: primaryVariant?.price || 0,
        compareAtPrice: primaryVariant?.mrp || undefined,
        inStock: (primaryVariant?.stock || 0) > 0,
      };
    });

    return NextResponse.json({ results, query });
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json({ error: 'Search failed' }, { status: 500 });
  }
}

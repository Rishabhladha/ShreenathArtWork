import React, { Suspense, cache } from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { ImageGallery } from '@/components/shop/ImageGallery';
import { VariantSelector } from '@/components/shop/VariantSelector';
import { ProductCard } from '@/components/shop/ProductCard';
import { ProductViewTracker } from '@/components/shop/ProductViewTracker';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { buildProductBreadcrumbs } from '@/lib/paths';
import { toAbsoluteSiteUrl } from '@/lib/site-url';
import { Truck, Maximize2, Home } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

const getProduct = cache(async (slug: string) => {
  return prisma.product.findUnique({
    where: { slug },
    include: {
      category: true,
      images: { orderBy: { displayOrder: 'asc' } },
      variants: { orderBy: { price: 'asc' } },
    },
  });
});

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product || product.status !== 'ACTIVE') return {};

  const minPrice = product.variants[0]?.price ? Math.round(product.variants[0].price / 100) : 0;
  const primaryImg = product.images[0]?.url || '/placeholder-artwork.svg';
  const cleanTitle = product.seoTitle
    ? product.seoTitle.replace(/\s*\|\s*KC Art\s*$/i, '')
    : product.title;

  return {
    title: cleanTitle,
    description:
      product.seoDescription ||
      `Authentic devotional painting from Nathdwara: ${product.title}. Hand painted using ${product.medium}. Starting from ₹${minPrice.toLocaleString('en-IN')}.`,
    openGraph: {
      title: product.title,
      description: product.description,
      images: [{ url: primaryImg }],
    },
  };
}

async function RelatedProductsSection({
  categoryId,
  productId,
  categoryName,
}: {
  categoryId: string;
  productId: string;
  categoryName: string;
}) {
  const relatedProducts = await prisma.product.findMany({
    where: {
      categoryId,
      id: { not: productId },
      status: 'ACTIVE',
    },
    include: {
      images: { orderBy: { displayOrder: 'asc' }, take: 1 },
      variants: { orderBy: { price: 'asc' } },
    },
    take: 3,
  });

  if (relatedProducts.length === 0) return null;

  return (
    <section className="pt-10 border-t border-slate-200 space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-semibold text-slate-900">
          More from {categoryName}
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {relatedProducts.map((p) => {
          const defaultVar = p.variants.find((v) => v.isDefault) || p.variants[0];
          const lowestPrice = p.variants[0]?.price ?? defaultVar?.price ?? 0;
          const hasPriceRange = new Set(p.variants.map((v) => v.price)).size > 1;
          const pImg = p.images[0]?.url || '/placeholder-artwork.svg';
          const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);

          return (
            <ProductCard
              key={p.id}
              id={p.id}
              title={p.title}
              slug={p.slug}
              categoryName={categoryName}
              price={hasPriceRange ? lowestPrice : (defaultVar?.price ?? 0)}
              mrp={hasPriceRange ? null : defaultVar?.mrp}
              image={pImg}
              stock={totalStock}
              variantCount={p.variants.length}
              hasPriceRange={hasPriceRange}
            />
          );
        })}
      </div>
    </section>
  );
}

function RelatedProductsSkeleton() {
  return (
    <div className="pt-10 border-t border-slate-200 space-y-5">
      <div className="h-6 w-52 bg-slate-200 rounded-md animate-pulse" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 animate-pulse"
          >
            <div className="aspect-[4/5] bg-slate-100 rounded-md w-full" />
            <div className="h-4 w-20 bg-slate-200 rounded-md" />
            <div className="h-5 w-3/4 bg-slate-200 rounded-md" />
            <div className="h-4 w-24 bg-slate-100 rounded-md" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product || product.status !== 'ACTIVE') {
    notFound();
  }

  const primaryImg = product.images[0]?.url || '/placeholder-artwork.svg';
  const variantPrices = product.variants.map((v) => v.price);
  const lowPricePaise = variantPrices.length > 0 ? Math.min(...variantPrices) : product.defaultPrice ?? 0;
  const highPricePaise = variantPrices.length > 0 ? Math.max(...variantPrices) : lowPricePaise;
  const jsonLdImages = (
    product.images.length > 0 ? product.images.map((img) => img.url) : ['/placeholder-artwork.svg']
  ).map((url) => toAbsoluteSiteUrl(url));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: product.description,
    image: jsonLdImages,
    brand: {
      '@type': 'Brand',
      name: 'KC Art',
    },
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'INR',
      lowPrice: lowPricePaise / 100,
      highPrice: highPricePaise / 100,
      offerCount: product.variants.length,
      availability:
        product.variants.some((v) => v.stock > 0)
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };

  const breadcrumbs = buildProductBreadcrumbs({
    productTitle: product.title,
    categoryName: product.category?.name,
    categorySlug: product.category?.slug,
  });

  return (
    <>
      <ProductViewTracker
        productId={product.id}
        title={product.title}
        slug={product.slug}
        category={product.category?.name}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-12 space-y-10">
        <Breadcrumbs items={breadcrumbs} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-start">
          <div className="lg:sticky lg:top-20">
            <ImageGallery title={product.title} images={product.images} />
          </div>

          <div className="space-y-6">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
              {product.title}
            </h1>

            <VariantSelector
              productId={product.id}
              title={product.title}
              slug={product.slug}
              image={primaryImg}
              medium={product.medium}
              dimensions={product.dimensions}
              variants={product.variants.map((v) => ({
                id: v.id,
                size: v.size,
                frame: v.frame,
                price: v.price,
                mrp: v.mrp,
                sku: v.sku,
                stock: v.stock,
                isDefault: v.isDefault,
              }))}
            />

            <div className="border-t border-slate-200 pt-6 space-y-2.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Description
              </h2>
              <div className="text-sm text-slate-600 leading-relaxed space-y-2 whitespace-pre-line">
                {product.description}
              </div>
            </div>

            {product.careInstructions && (
              <div className="border-t border-slate-200 pt-6 space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Care Instructions
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {product.careInstructions}
                </p>
              </div>
            )}

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5 text-xs sm:text-sm text-slate-700">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Carefully packed and dispatched within 3–5 business days across India.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Maximize2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Custom sizes and framing options available on request.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <Home className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Crafted for home temples, pooja rooms, living spaces, and auspicious gifting.
                </span>
              </div>
            </div>
          </div>
        </div>

        <Suspense fallback={<RelatedProductsSkeleton />}>
          <RelatedProductsSection
            categoryId={product.categoryId}
            productId={product.id}
            categoryName={product.category.name}
          />
        </Suspense>
      </div>
    </>
  );
}

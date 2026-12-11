import prisma from '@/lib/prisma';

const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID_RE.test(value);
}

export interface HydratedCartItem {
  id: string;
  productId: string;
  variantId: string;
  title: string;
  slug: string;
  image: string;
  size: string;
  frame: string;
  price: number;
  mrp: number | null;
  quantity: number;
  maxStock: number;
}

export interface HydratedWishlistItem {
  productId: string;
  title: string;
  slug: string;
  price: number;
  image: string;
}

/**
 * Loads the authenticated user's persisted cart and wishlist from MongoDB,
 * hydrated with live product/variant metadata and pruned of inactive or out-of-stock entries.
 */
export async function loadHydratedAccountData(userId: string): Promise<{
  cartItems: HydratedCartItem[];
  wishlistItems: HydratedWishlistItem[];
}> {
  const [rawCart, rawWishlist] = await Promise.all([
    prisma.cartItem.findMany({
      where: { userId },
      include: {
        product: {
          include: {
            images: {
              orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
              take: 1,
            },
          },
        },
        variant: true,
      },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.wishlistItem.findMany({
      where: { userId },
      include: {
        product: {
          include: {
            images: {
              orderBy: [{ isPrimary: 'desc' }, { displayOrder: 'asc' }],
              take: 1,
            },
            variants: {
              orderBy: { price: 'asc' },
              take: 1,
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  const staleCartIds: string[] = [];
  const cartItems: HydratedCartItem[] = [];

  for (const row of rawCart) {
    if (!row.product || !row.variant || row.product.status !== 'ACTIVE' || row.variant.stock <= 0) {
      staleCartIds.push(row.id);
      continue;
    }

    const clampedQty = Math.max(1, Math.min(row.quantity, row.variant.stock, 99));
    cartItems.push({
      id: `${row.productId}-${row.variantId}`,
      productId: row.productId,
      variantId: row.variantId,
      title: row.product.title,
      slug: row.product.slug,
      image: row.product.images[0]?.url?.trim() || '/placeholder-artwork.svg',
      size: row.variant.size,
      frame: row.variant.frame,
      price: row.variant.price,
      mrp: row.variant.mrp ?? null,
      quantity: clampedQty,
      maxStock: row.variant.stock,
    });
  }

  const staleWishlistIds: string[] = [];
  const wishlistItems: HydratedWishlistItem[] = [];

  for (const row of rawWishlist) {
    if (!row.product || row.product.status !== 'ACTIVE') {
      staleWishlistIds.push(row.id);
      continue;
    }

    wishlistItems.push({
      productId: row.productId,
      title: row.product.title,
      slug: row.product.slug,
      price: row.product.defaultPrice || row.product.variants[0]?.price || 0,
      image: row.product.images[0]?.url?.trim() || '/placeholder-artwork.svg',
    });
  }

  if (staleCartIds.length > 0) {
    void prisma.cartItem.deleteMany({ where: { id: { in: staleCartIds } } }).catch(() => {});
  }
  if (staleWishlistIds.length > 0) {
    void prisma.wishlistItem.deleteMany({ where: { id: { in: staleWishlistIds } } }).catch(() => {});
  }

  return { cartItems, wishlistItems };
}

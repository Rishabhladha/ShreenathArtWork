import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { requireAdminSession } from '@/lib/auth';
import { productSchema } from '@/lib/validators';
import { logAuditAction } from '@/lib/audit';
import { getDefaultProductPrice } from '@/lib/products';
import { revalidateCatalogCache } from '@/lib/settings';

interface RouteProps {
  params: Promise<{ id: string }>;
}

export async function GET(req: Request, { params }: RouteProps) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        variants: true,
        images: { orderBy: { displayOrder: 'asc' } },
      },
    });

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error('Get product error:', error);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2025' || error.code === 'P2023')
    ) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to load product' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: RouteProps) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const result = productSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const data = result.data;

    // 1. Check slug collision with other paintings
    const existingSlug = await prisma.product.findFirst({
      where: { slug: data.slug, id: { not: id } },
    });
    if (existingSlug) {
      return NextResponse.json(
        { error: `Another painting with URL slug "${data.slug}" already exists.` },
        { status: 400 }
      );
    }

    // 2. Check for duplicate SKUs within the submitted list
    const submittedSkus = data.variants.map((v) => v.sku.trim());
    const seenSkus = new Set<string>();
    for (const sku of submittedSkus) {
      if (seenSkus.has(sku.toLowerCase())) {
        return NextResponse.json(
          { error: `Duplicate SKU "${sku}" found within your variants. Each variant must have a unique SKU.` },
          { status: 400 }
        );
      }
      seenSkus.add(sku.toLowerCase());
    }

    // 3. Check if any SKU is already taken by a variant belonging to a DIFFERENT product
    const conflictingVariant = await prisma.productVariant.findFirst({
      where: {
        sku: { in: submittedSkus },
        productId: { not: id },
      },
      select: {
        sku: true,
        product: { select: { title: true } },
      },
    });

    if (conflictingVariant) {
      return NextResponse.json(
        {
          error: `SKU "${conflictingVariant.sku}" is already assigned to "${conflictingVariant.product.title}". Please use a distinct SKU.`,
        },
        { status: 400 }
      );
    }

    // 4. Verify category exists
    const categoryExists = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    });
    if (!categoryExists) {
      return NextResponse.json(
        { error: 'Selected artwork category does not exist.' },
        { status: 400 }
      );
    }

    // 4b. Verify target product exists before starting transaction
    const existingProduct = await prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existingProduct) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const defaultPrice = getDefaultProductPrice(data.variants);

    // 5-7. Atomically update product, replace images, and upsert/retire variants
    const updated = await prisma.$transaction(
      async (tx) => {
        await tx.product.update({
          where: { id },
          data: {
            title: data.title,
            slug: data.slug,
            description: data.description,
            categoryId: data.categoryId,
            medium: data.medium,
            dimensions: data.dimensions,
            careInstructions: data.careInstructions || null,
            tags: data.tags || null,
            featured: data.featured,
            status: data.status,
            defaultPrice,
            seoTitle: data.seoTitle || null,
            seoDescription: data.seoDescription || null,
          },
        });

        await tx.productImage.deleteMany({ where: { productId: id } });
        if (data.images && data.images.length > 0) {
          await tx.productImage.createMany({
            data: data.images.map((img, idx) => ({
              productId: id,
              url: img.url,
              altText: img.altText || `${data.title} photo ${idx + 1}`,
              displayOrder: img.displayOrder ?? idx,
              isPrimary: img.isPrimary ?? idx === 0,
            })),
          });
        }

        const existingVariants = await tx.productVariant.findMany({
          where: { productId: id },
        });

        const matchedVariantIds = new Set<string>();
        const variantPlans = data.variants.map((v) => {
          const cleanSku = v.sku.trim();
          const match =
            (v.id
              ? existingVariants.find((ev) => !matchedVariantIds.has(ev.id) && ev.id === v.id)
              : undefined) ||
            existingVariants.find((ev) => !matchedVariantIds.has(ev.id) && ev.sku === cleanSku);

          if (match) {
            matchedVariantIds.add(match.id);
          }

          return { variant: v, cleanSku, match };
        });

        const obsoleteVariants = existingVariants.filter((ev) => !matchedVariantIds.has(ev.id));
        const referencedVariantIds = new Set<string>();
        if (obsoleteVariants.length > 0) {
          const obsoleteIds = obsoleteVariants.map((ev) => ev.id);
          const referencedItems = await tx.orderItem.findMany({
            where: { variantId: { in: obsoleteIds } },
            select: { variantId: true },
          });
          for (const item of referencedItems) {
            referencedVariantIds.add(item.variantId);
          }

          // Delete unreferenced obsolete variants before updating/creating so freed SKUs cannot hit P2002
          for (const ev of obsoleteVariants) {
            if (!referencedVariantIds.has(ev.id)) {
              await tx.productVariant.delete({ where: { id: ev.id } });
            }
          }
        }

        for (const { variant: v, cleanSku, match } of variantPlans) {
          if (match) {
            await tx.productVariant.update({
              where: { id: match.id },
              data: {
                size: v.size,
                frame: v.frame,
                price: v.price,
                mrp: v.mrp || null,
                sku: cleanSku,
                stock: v.stock,
                isDefault: v.isDefault,
              },
            });
          } else {
            await tx.productVariant.create({
              data: {
                productId: id,
                size: v.size,
                frame: v.frame,
                price: v.price,
                mrp: v.mrp || null,
                sku: cleanSku,
                stock: v.stock,
                isDefault: v.isDefault,
              },
            });
          }
        }

        for (const ev of obsoleteVariants) {
          if (referencedVariantIds.has(ev.id)) {
            // Preserve order-referenced variant history and zero stock
            await tx.productVariant.update({
              where: { id: ev.id },
              data: { stock: 0, isDefault: false },
            });
          }
        }

        return tx.product.findUnique({
          where: { id },
          include: {
            variants: true,
            images: { orderBy: { displayOrder: 'asc' } },
            category: true,
          },
        });
      },
      { timeout: 15000 }
    );

    if (!updated) {
      return NextResponse.json({ error: 'Product not found after update' }, { status: 404 });
    }

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'UPDATE_PRODUCT',
      entity: 'Product',
      entityId: id,
      details: { title: updated.title },
    });

    revalidateCatalogCache();

    return NextResponse.json({ success: true, product: updated });
  } catch (error) {
    console.error('Update product error:', error);

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        const target = (error.meta?.target as string[]) || [];
        return NextResponse.json(
          {
            error: `A unique constraint failed on ${target.join(', ') || 'field'}. Please ensure all SKUs and slugs are unique.`,
          },
          { status: 400 }
        );
      }
      if (error.code === 'P2025' || error.code === 'P2023') {
        return NextResponse.json({ error: 'Product not found' }, { status: 404 });
      }
    }

    return NextResponse.json(
      {
        error: 'Failed to update painting. Please try again.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: RouteProps) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const existing = await prisma.product.findUnique({
      where: { id },
      select: { id: true, title: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    const orderItemCount = await prisma.orderItem.count({
      where: { productId: id },
    });

    if (orderItemCount > 0) {
      const archived = await prisma.product.update({
        where: { id },
        data: { status: 'ARCHIVED', featured: false },
      });

      await logAuditAction({
        adminUserId: session.user.id,
        adminEmail: session.user.email || 'admin',
        action: 'ARCHIVE_PRODUCT',
        entity: 'Product',
        entityId: id,
        details: { title: archived.title, orderItemCount },
      });

      revalidateCatalogCache();

      return NextResponse.json({ success: true, archived: true, product: archived });
    }

    const deleted = await prisma.product.delete({
      where: { id },
    });

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'DELETE_PRODUCT',
      entity: 'Product',
      entityId: id,
      details: { title: deleted.title },
    });

    revalidateCatalogCache();

    return NextResponse.json({ success: true, archived: false });
  } catch (error) {
    console.error('Delete product error:', error);
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2025' || error.code === 'P2023')
    ) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json(
      { error: 'Could not delete product. It may have associated customer orders.' },
      { status: 400 }
    );
  }
}

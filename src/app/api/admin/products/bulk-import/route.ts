import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { requireAdminSession } from '@/lib/auth';
import { logAuditAction } from '@/lib/audit';

interface CsvProductRow {
  title: string;
  categorySlug: string;
  medium: string;
  dimensions: string;
  description?: string;
  size: string;
  frame: string;
  price: number; // in Rupees
  mrp?: number; // in Rupees
  costPrice?: number; // in Rupees
  sku: string;
  stock: number;
  imageUrl?: string;
}

export async function POST(req: NextRequest) {
  const session = await requireAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rows: CsvProductRow[] = body.rows || [];
    const isDryRun = Boolean(body.dryRun);

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { error: 'No artwork rows provided in import payload' },
        { status: 400 }
      );
    }

    // Pre-load all categories and existing SKUs for fast batch validation
    const [categories, existingVariants, existingProducts] = await Promise.all([
      prisma.category.findMany({ select: { id: true, slug: true, name: true } }),
      prisma.productVariant.findMany({ select: { sku: true } }),
      prisma.product.findMany({ select: { slug: true } }),
    ]);

    const categoryMap = new Map(categories.map((c) => [c.slug.toLowerCase(), c]));
    const existingSkuSet = new Set(existingVariants.map((v) => v.sku.toLowerCase()));
    const existingSlugSet = new Set(existingProducts.map((p) => p.slug.toLowerCase()));

    const seenBatchSkus = new Set<string>();
    const seenBatchSlugs = new Set<string>();

    const validationReport: Array<{
      rowIndex: number;
      title: string;
      sku: string;
      status: 'VALID' | 'ERROR';
      errors: string[];
    }> = [];

    const validRows: Array<CsvProductRow & { categoryId: string; slug: string }> = [];

    rows.forEach((row, idx) => {
      const rowErrors: string[] = [];

      if (!row.title || row.title.trim().length < 2) {
        rowErrors.push('Missing or invalid title');
      }

      const cleanCategorySlug = (row.categorySlug || '').trim().toLowerCase();
      const matchedCat = categoryMap.get(cleanCategorySlug);
      if (!matchedCat) {
        rowErrors.push(`Category slug "${row.categorySlug}" does not exist`);
      }

      if (!row.sku || row.sku.trim().length < 2) {
        rowErrors.push('Missing SKU');
      } else {
        const cleanSku = row.sku.trim().toLowerCase();
        if (existingSkuSet.has(cleanSku)) {
          rowErrors.push(`SKU "${row.sku}" already exists in gallery catalog`);
        } else if (seenBatchSkus.has(cleanSku)) {
          rowErrors.push(`Duplicate SKU "${row.sku}" in this import file`);
        } else {
          seenBatchSkus.add(cleanSku);
        }
      }

      if (!row.price || row.price <= 0) {
        rowErrors.push('Price must be greater than zero');
      }

      if (row.stock < 0) {
        rowErrors.push('Stock cannot be negative');
      }

      // Generate slug
      const baseSlug = (row.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      const uniqueSlug = `${baseSlug}-${row.sku?.slice(-4).toLowerCase() || 'art'}`;

      if (existingSlugSet.has(uniqueSlug) || seenBatchSlugs.has(uniqueSlug)) {
        rowErrors.push(`Generated slug "${uniqueSlug}" collides with an existing artwork`);
      } else {
        seenBatchSlugs.add(uniqueSlug);
      }

      if (rowErrors.length > 0) {
        validationReport.push({
          rowIndex: idx + 1,
          title: row.title || 'Untitled',
          sku: row.sku || 'N/A',
          status: 'ERROR',
          errors: rowErrors,
        });
      } else {
        validationReport.push({
          rowIndex: idx + 1,
          title: row.title,
          sku: row.sku,
          status: 'VALID',
          errors: [],
        });
        if (matchedCat) {
          validRows.push({
            ...row,
            categoryId: matchedCat.id,
            slug: uniqueSlug,
          });
        }
      }
    });

    const totalValid = validRows.length;
    const totalErrors = validationReport.filter((r) => r.status === 'ERROR').length;

    // If dry run, return validation report only
    if (isDryRun || totalErrors > 0) {
      return NextResponse.json({
        dryRun: isDryRun,
        readyToImport: totalErrors === 0,
        totalRows: rows.length,
        totalValid,
        totalErrors,
        report: validationReport,
      });
    }

    // Execute bulk creation
    let importedCount = 0;
    for (const item of validRows) {
      await prisma.product.create({
        data: {
          title: item.title.trim(),
          slug: item.slug,
          description:
            item.description?.trim() ||
            `Authentic traditional Nathdwara temple artwork: ${item.title}. Handcrafted with natural stone pigments.`,
          categoryId: item.categoryId,
          medium: item.medium?.trim() || 'Natural stone pigments on cotton cloth',
          dimensions: item.dimensions?.trim() || '24 x 36 inches',
          status: 'ACTIVE',
          images: item.imageUrl
            ? {
                create: [
                  {
                    url: item.imageUrl.trim(),
                    altText: item.title,
                    displayOrder: 0,
                    isPrimary: true,
                  },
                ],
              }
            : undefined,
          variants: {
            create: [
              {
                size: item.size?.trim() || '24 x 36 in',
                frame: item.frame?.trim() || 'Unframed / Rolled',
                price: Math.round(item.price * 100),
                mrp: item.mrp ? Math.round(item.mrp * 100) : null,
                costPrice: item.costPrice ? Math.round(item.costPrice * 100) : null,
                sku: item.sku.trim(),
                stock: item.stock || 1,
                isDefault: true,
              },
            ],
          },
        },
      });
      importedCount++;
    }

    await logAuditAction({
      adminUserId: session.user.id,
      adminEmail: session.user.email || 'admin',
      action: 'BULK_IMPORT_PRODUCTS',
      entity: 'Product',
      entityId: 'batch',
      details: { importedCount, totalRows: rows.length },
    });

    return NextResponse.json({
      success: true,
      dryRun: false,
      importedCount,
      totalRows: rows.length,
      report: validationReport,
    });
  } catch (error) {
    console.error('Bulk import error:', error);
    return NextResponse.json({ error: 'Bulk import execution failed' }, { status: 500 });
  }
}

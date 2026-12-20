import React from 'react';
import { notFound, redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { Prisma } from '@/lib/db-types';
import { ProductForm } from '@/components/admin/ProductForm';
import { PATHS } from '@/lib/paths';
import { isValidObjectId } from '@/lib/account-sync-server';

interface EditProductPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditProductPage({ params }: EditProductPageProps) {
  const session = await requireAdminSession();
  if (!session) {
    redirect(PATHS.admin.login());
  }

  const { id } = await params;
  if (!isValidObjectId(id)) {
    notFound();
  }

  let product;
  let categories;
  try {
    [product, categories] = await Promise.all([
      prisma.product.findUnique({
        where: { id },
        include: {
          variants: { orderBy: { price: 'asc' } },
          images: { orderBy: { displayOrder: 'asc' } },
        },
      }),
      prisma.category.findMany({
        orderBy: { displayOrder: 'asc' },
        select: { id: true, name: true },
      }),
    ]);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2023') {
      notFound();
    }
    throw error;
  }

  if (!product) {
    notFound();
  }

  return <ProductForm initialProduct={product} categories={categories} />;
}

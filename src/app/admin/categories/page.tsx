import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminCategoryManager } from '@/components/admin/AdminCategoryManager';
import { Layers } from 'lucide-react';

export default async function AdminCategoriesPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const categories = await prisma.category.findMany({
    orderBy: { displayOrder: 'asc' },
    include: {
      _count: { select: { products: true } },
    },
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <Layers className="w-6 h-6 text-blue-600" />
            <span>Categories & Art Series ({categories.length})</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Organize gallery artworks by tradition (Pichwai, Sanctum Portraits, Festival & Utsav, Miniature Art, Large Format).
          </p>
        </div>
      </div>

      <AdminCategoryManager initialCategories={categories} />
    </div>
  );
}

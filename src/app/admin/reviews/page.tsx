import React from 'react';
import { redirect } from 'next/navigation';
import { requireAdminSession } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { AdminReviewModerator } from '@/components/admin/AdminReviewModerator';
import { MessageSquare } from 'lucide-react';

export default async function AdminReviewsPage() {
  const session = await requireAdminSession();
  if (!session) {
    redirect('/admin/login');
  }

  const reviews = await prisma.review.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      product: { select: { title: true, slug: true } },
      user: { select: { name: true, email: true } },
    },
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-semibold text-2xl text-slate-900 tracking-tight flex items-center gap-2">
            <MessageSquare className="w-6 h-6 text-blue-600" />
            <span>Collector Reviews Moderation ({reviews.length})</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Moderate verified collector feedback. Reviews only show on public artwork pages once approved.
          </p>
        </div>
      </div>

      <AdminReviewModerator initialReviews={reviews} />
    </div>
  );
}

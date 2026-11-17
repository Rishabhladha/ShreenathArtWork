'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Star, Check, X, Trash2 } from 'lucide-react';

interface ReviewItem {
  id: string;
  rating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string | Date;
  product: { title: string; slug: string };
  user: { name?: string | null; email?: string | null };
}

export function AdminReviewModerator({ initialReviews }: { initialReviews: ReviewItem[] }) {
  const [reviews, setReviews] = useState(initialReviews);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleToggleApproval = async (id: string, isApproved: boolean) => {
    setLoadingId(id);
    setError(null);
    try {
      const res = await fetch('/api/admin/reviews', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId: id, isApproved }),
      });

      if (res.ok) {
        setReviews((prev) =>
          prev.map((r) => (r.id === id ? { ...r, isApproved } : r))
        );
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to update review status.');
      }
    } catch {
      setError('Technical error updating review approval.');
    } finally {
      setLoadingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to permanently delete this review?')) return;
    setLoadingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/reviews?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setReviews((prev) => prev.filter((r) => r.id !== id));
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to delete review.');
      }
    } catch {
      setError('Technical error deleting review.');
    } finally {
      setLoadingId(null);
    }
  };

  if (reviews.length === 0) {
    return (
      <div className="admin-card p-12 text-center text-xs text-slate-500">
        No reviews submitted yet. Remember: reviews can only be submitted by logged-in collectors with delivered orders.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800">
          {error}
        </div>
      )}
      {reviews.map((r) => (
        <div
          key={r.id}
          className="admin-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
        >
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-3">
              <Link
                href={`/product/${r.product.slug}`}
                target="_blank"
                className="font-serif font-semibold text-sm text-[#0F172A] hover:text-[#D4AF37] hover:underline transition-colors"
              >
                {r.product.title}
              </Link>
              <div className="flex text-[#D4AF37]">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-3 h-3 ${
                      star <= r.rating ? 'fill-[#D4AF37] text-[#D4AF37]' : 'text-slate-200'
                    }`}
                  />
                ))}
              </div>
            </div>

            <p className="text-slate-600 leading-relaxed italic">&ldquo;{r.comment}&rdquo;</p>

            <p className="text-[11px] text-slate-400">
              By {r.user.name || r.user.email} on{' '}
              {new Date(r.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {r.isApproved ? (
              <span className="px-2 py-1 text-[11px] rounded-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Approved (Live)
              </span>
            ) : (
              <span className="px-2 py-1 text-[11px] rounded-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                Pending Moderation
              </span>
            )}

            <button
              type="button"
              onClick={() => handleToggleApproval(r.id, !r.isApproved)}
              disabled={loadingId === r.id}
              className="admin-btn-secondary text-xs py-1.5 px-3"
            >
              {r.isApproved ? 'Unapprove' : 'Approve'}
            </button>

            <button
              type="button"
              onClick={() => handleDelete(r.id)}
              disabled={loadingId === r.id}
              className="p-2 text-slate-400 hover:text-rose-600 border border-[#E2E8F0] hover:bg-rose-50 rounded-md transition-colors"
              title="Delete review"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}


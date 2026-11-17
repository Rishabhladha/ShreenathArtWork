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
      <div className="card p-12 text-center text-xs text-[var(--ink-soft)]">
        No reviews submitted yet. Remember: reviews can only be submitted by logged-in collectors with delivered orders.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-300 rounded-md text-xs text-rose-800">
          {error}
        </div>
      )}
      {reviews.map((r) => (
        <div
          key={r.id}
          className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
        >
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-3">
              <Link
                href={`/product/${r.product.slug}`}
                target="_blank"
                className="font-serif font-semibold text-sm text-[var(--ink-dark)] hover:text-[var(--gold)] hover:underline transition-colors"
              >
                {r.product.title}
              </Link>
              <div className="flex text-[var(--gold)]">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-3 h-3 ${
                      star <= r.rating ? 'fill-[var(--gold)] text-[var(--gold)]' : 'text-slate-200 dark:text-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            <p className="text-[var(--ink-mid)] leading-relaxed italic">&ldquo;{r.comment}&rdquo;</p>

            <p className="text-[11px] text-[var(--ink-muted)] font-mono-data">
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
              <span className="stamp-badge bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                Approved (Live)
              </span>
            ) : (
              <span className="stamp-badge bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800">
                Pending Moderation
              </span>
            )}

            <button
              type="button"
              onClick={() => handleToggleApproval(r.id, !r.isApproved)}
              disabled={loadingId === r.id}
              className="btn btn-ghost text-xs py-1.5 px-3"
            >
              {r.isApproved ? 'Unapprove' : 'Approve'}
            </button>

            <button
              type="button"
              onClick={() => handleDelete(r.id)}
              disabled={loadingId === r.id}
              className="p-2 text-[var(--ink-muted)] hover:text-rose-600 border border-[var(--edge)] hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-md transition-colors"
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


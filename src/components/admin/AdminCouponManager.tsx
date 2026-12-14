'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { Plus, Tag, AlertCircle, Trash2 } from 'lucide-react';

export interface CouponItem {
  id: string;
  code: string;
  description?: string | null;
  discountType: 'PERCENT' | 'FLAT';
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number | null;
  usageLimit?: number | null;
  usageCount: number;
  isActive: boolean;
  expiresAt?: string | Date | null;
  createdAt?: string | Date;
}

export function AdminCouponManager({ initialCoupons }: { initialCoupons: CouponItem[] }) {
  const router = useRouter();
  const [coupons, setCoupons] = useState(initialCoupons);

  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'PERCENT' | 'FLAT'>('PERCENT');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderRupees, setMinOrderRupees] = useState('5000');
  const [maxDiscountRupees, setMaxDiscountRupees] = useState('2000');
  const [usageLimit, setUsageLimit] = useState('100');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const res = await fetch(PATHS.api.admin.coupons, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isActive: !currentStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update coupon');
      setCoupons((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isActive: !currentStatus } : c))
      );
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating coupon');
    }
  };

  const handleDelete = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to delete or deactivate coupon "${code}"?`)) return;
    setError(null);

    try {
      const res = await fetch(`${PATHS.api.admin.coupons}?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete coupon');
      if (data.coupon && !data.coupon.isActive) {
        setCoupons((prev) =>
          prev.map((c) => (c.id === id ? { ...c, isActive: false } : c))
        );
        setError('Coupon had existing redemptions and was deactivated instead of permanently deleted.');
      } else {
        setCoupons((prev) => prev.filter((c) => c.id !== id));
      }
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error deleting coupon');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const payload = {
        code: code.trim().toUpperCase(),
        description,
        discountType,
        discountValue: discountType === 'PERCENT' ? parseInt(discountValue, 10) : parseInt(discountValue, 10) * 100,
        minOrderValue: parseInt(minOrderRupees, 10) * 100,
        maxDiscount: maxDiscountRupees ? parseInt(maxDiscountRupees, 10) * 100 : null,
        usageLimit: usageLimit ? parseInt(usageLimit, 10) : null,
        isActive: true,
      };

      const res = await fetch(PATHS.api.admin.coupons, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create coupon');

      setCoupons((prev) => [{ ...data.coupon, _count: { redemptions: 0 } }, ...prev]);
      setCode('');
      setDescription('');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-3">
        <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg divide-y divide-slate-200 dark:divide-neutral-800">
          {coupons.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500 dark:text-neutral-400 space-y-1.5">
              <Tag className="w-6 h-6 mx-auto text-blue-600 dark:text-blue-400" />
              <p className="font-medium text-slate-900 dark:text-neutral-100">No coupons yet</p>
            </div>
          ) : (
            coupons.map((c) => (
              <div key={c.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 text-xs hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900 dark:text-neutral-100">{c.code}</span>
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 font-semibold text-[10px]">
                      {c.discountType === 'PERCENT' ? `${c.discountValue}% OFF` : `${formatPrice(c.discountValue)} OFF`}
                    </span>
                  </div>
                  {c.description && <p className="text-slate-600 dark:text-neutral-300">{c.description}</p>}
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Min order: {formatPrice(c.minOrderValue)}{' '}
                    {c.maxDiscount && `• Max discount: ${formatPrice(c.maxDiscount)}`}{' '}
                    • Redemptions: {c.usageCount} {c.usageLimit ? `/ ${c.usageLimit}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleActive(c.id, c.isActive)}
                    aria-pressed={c.isActive}
                    className={`min-h-[36px] px-3 py-1 text-[11px] rounded-md border font-medium transition-colors focus-ring ${
                      c.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60 dark:hover:bg-red-950/60 dark:hover:text-red-300 dark:hover:border-red-800/60'
                        : 'bg-red-50 text-red-700 border-red-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/60 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 dark:hover:border-emerald-800/60'
                    }`}
                  >
                    {c.isActive ? 'Active' : 'Disabled'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id, c.code)}
                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-slate-400 dark:text-neutral-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors focus-ring"
                    title="Delete or deactivate coupon"
                    aria-label={`Delete coupon ${c.code}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="p-5 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-lg space-y-4 h-fit">
        <h2 className="text-base font-semibold text-slate-900 dark:text-neutral-100">
          Create Coupon
        </h2>

        {error && (
          <div
            role="alert"
            className="p-2.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-1.5"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div className="space-y-1">
            <label htmlFor="coupon-code" className="block font-medium text-slate-700 dark:text-neutral-300">
              Coupon Code *
            </label>
            <input
              id="coupon-code"
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. UTSAV15"
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 font-mono uppercase focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="coupon-type" className="block font-medium text-slate-700 dark:text-neutral-300">
              Discount Type *
            </label>
            <select
              id="coupon-type"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'PERCENT' | 'FLAT')}
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            >
              <option value="PERCENT">Percentage Discount (%)</option>
              <option value="FLAT">Flat Rupee Amount (INR)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="coupon-value" className="block font-medium text-slate-700 dark:text-neutral-300">
              {discountType === 'PERCENT' ? 'Discount Percent (1 - 100)' : 'Flat Discount (INR)'}
            </label>
            <input
              id="coupon-value"
              type="number"
              required
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="coupon-min-order" className="block font-medium text-slate-700 dark:text-neutral-300">
              Min Order Value (INR)
            </label>
            <input
              id="coupon-min-order"
              type="number"
              value={minOrderRupees}
              onChange={(e) => setMinOrderRupees(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          {discountType === 'PERCENT' && (
            <div className="space-y-1">
              <label htmlFor="coupon-max-discount" className="block font-medium text-slate-700 dark:text-neutral-300">
                Max Discount (INR, Optional)
              </label>
              <input
                id="coupon-max-discount"
                type="number"
                value={maxDiscountRupees}
                onChange={(e) => setMaxDiscountRupees(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
              />
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="coupon-usage-limit" className="block font-medium text-slate-700 dark:text-neutral-300">
              Usage Limit (Optional)
            </label>
            <input
              id="coupon-usage-limit"
              type="number"
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
              className="w-full min-h-[40px] px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="coupon-description" className="block font-medium text-slate-700 dark:text-neutral-300">
              Description
            </label>
            <textarea
              id="coupon-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Festive discount"
              className="w-full px-2.5 py-2 border border-slate-200 dark:border-neutral-700 rounded-md bg-white dark:bg-neutral-800 text-slate-900 dark:text-neutral-100 placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:border-blue-600 dark:focus:border-blue-500 focus-ring"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-primary text-xs py-2.5 flex items-center justify-center gap-1.5 disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{loading ? 'Creating...' : 'Create Coupon'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}

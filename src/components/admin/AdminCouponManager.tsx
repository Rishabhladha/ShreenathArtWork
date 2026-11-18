'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/money';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Plus, Tag, CheckCircle2, AlertCircle, Trash2 } from 'lucide-react';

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
      const res = await fetch('/api/admin/coupons', {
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
    if (!confirm(`Are you sure you want to delete coupon "${code}"?`)) return;
    setError(null);

    try {
      const res = await fetch(`/api/admin/coupons/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setCoupons((prev) => prev.filter((c) => c.id !== id));
        router.refresh();
      } else {
        const d = await res.json();
        setError(d.error || 'Failed to delete');
      }
    } catch {
      setError('Technical error deleting coupon');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/admin/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          description: description.trim(),
          discountType,
          discountValue: parseInt(discountValue, 10),
          minOrderValue: Math.round(parseFloat(minOrderRupees || '0') * 100),
          maxDiscount: maxDiscountRupees ? Math.round(parseFloat(maxDiscountRupees) * 100) : null,
          usageLimit: usageLimit ? parseInt(usageLimit, 10) : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create coupon');

      setCoupons((prev) => [data.coupon, ...prev]);
      setCode('');
      setDescription('');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create coupon');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Coupons Table (2 Cols) */}
      <div className="lg:col-span-2 space-y-4">
        <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
            <h2 className="font-semibold text-sm text-slate-900">
              Active Promotion Codes ({coupons.length})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Code</th>
                  <th className="py-2.5 px-4 font-semibold">Discount</th>
                  <th className="py-2.5 px-4 font-semibold">Min Order</th>
                  <th className="py-2.5 px-4 font-semibold text-center">Usage</th>
                  <th className="py-2.5 px-4 font-semibold text-center">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {coupons.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No promotion codes configured yet.
                    </td>
                  </tr>
                ) : (
                  coupons.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4">
                        <span className="font-mono font-bold text-slate-900 block text-xs">
                          {c.code}
                        </span>
                        {c.description && (
                          <span className="text-[10px] text-slate-400">{c.description}</span>
                        )}
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-blue-600">
                        {c.discountType === 'PERCENT' ? `${c.discountValue}% OFF` : `₹${c.discountValue / 100} FLAT`}
                      </td>

                      <td className="py-3 px-4 font-mono text-slate-600">
                        {formatPrice(c.minOrderValue)}
                      </td>

                      <td className="py-3 px-4 text-center font-mono text-slate-700">
                        {c.usageCount} {c.usageLimit ? `/ ${c.usageLimit}` : ''}
                      </td>

                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(c.id, c.isActive)}
                          className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-bold border transition-colors ${
                            c.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {c.isActive ? 'ACTIVE' : 'DISABLED'}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(c.id, c.code)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Delete Coupon"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Coupon Form (1 Col) */}
      <div className="space-y-4">
        <form onSubmit={handleCreate} className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3.5 text-xs">
          <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
            <Tag className="w-4 h-4 text-blue-600" />
            <span>Create Promotional Coupon</span>
          </h2>

          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Coupon Code *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. DIWALI15 or FESTIVE20"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 font-mono font-bold uppercase outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block font-medium text-slate-700">Description</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. 15% festive discount on all Pichwai"
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-500 text-slate-900 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Type</label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as any)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 outline-none"
              >
                <option value="PERCENT">Percentage (%)</option>
                <option value="FLAT">Flat INR (₹)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Value *</label>
              <input
                type="number"
                required
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 font-mono font-bold outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Min Order (₹)</label>
              <input
                type="number"
                value={minOrderRupees}
                onChange={(e) => setMinOrderRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 font-mono outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-medium text-slate-700">Max Discount (₹)</label>
              <input
                type="number"
                value={maxDiscountRupees}
                onChange={(e) => setMaxDiscountRupees(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white text-slate-900 font-mono outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs disabled:opacity-60 transition-colors"
          >
            {loading ? 'Creating...' : 'Create Promotional Coupon'}
          </button>
        </form>
      </div>
    </div>
  );
}

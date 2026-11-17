'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/lib/money';
import { Edit2, Check, X, AlertTriangle, Clock } from 'lucide-react';

interface InventoryVariant {
  id: string;
  sku: string;
  size: string;
  frame: string;
  price: number;
  stock: number;
  reserved?: number;
  product: {
    title: string;
    slug: string;
  };
}

export function AdminInventoryManager({ initialVariants }: { initialVariants: InventoryVariant[] }) {
  const [variants, setVariants] = useState(initialVariants);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStock, setEditStock] = useState<number>(0);
  const [editReason, setEditReason] = useState<string>('Physical haveli audit count');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startEdit = (v: InventoryVariant) => {
    setError(null);
    setEditingId(v.id);
    setEditStock(v.stock);
    setEditReason('Physical count adjustment');
  };

  const handleSave = async (id: string) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: id,
          newStock: editStock,
          reason: editReason,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setVariants((prev) =>
          prev.map((item) => (item.id === id ? { ...item, stock: editStock } : item))
        );
        setEditingId(null);
      } else {
        setError(data.error || 'Failed to update stock');
      }
    } catch {
      setError('Technical error updating stock count');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="admin-card overflow-hidden">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#F8FAFC] text-slate-500 border-b border-[#E2E8F0] font-semibold text-[11px] uppercase tracking-wider">
            <tr>
              <th className="py-2.5 px-3">Artwork Title</th>
              <th className="py-2.5 px-3">SKU</th>
              <th className="py-2.5 px-3">Size / Frame</th>
              <th className="py-2.5 px-3">Price</th>
              <th className="py-2.5 px-3 text-center">Physical Stock</th>
              <th className="py-2.5 px-3 text-center">Reserved Hold</th>
              <th className="py-2.5 px-3 text-center">Available to Sell</th>
              <th className="py-2.5 px-3 text-right">Adjust Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {variants.map((v) => {
              const isEditing = editingId === v.id;
              const reserved = v.reserved || 0;
              const available = Math.max(0, v.stock - reserved);

              return (
                <tr key={v.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-2.5 px-3 font-medium text-[#0F172A]">
                    <Link
                      href={`/product/${v.product.slug}`}
                      target="_blank"
                      className="hover:text-[#D4AF37] hover:underline transition-colors"
                    >
                      {v.product.title}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-500">{v.sku}</td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {v.size} • {v.frame}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#0F172A] font-mono">
                    {formatPrice(v.price)}
                  </td>

                  {/* Physical Stock */}
                  <td className="py-2.5 px-3 text-center">
                    {isEditing ? (
                      <input
                        type="number"
                        min={0}
                        value={editStock}
                        onChange={(e) => setEditStock(parseInt(e.target.value || '0', 10))}
                        className="w-16 px-1.5 py-0.5 border border-[#E2E8F0] rounded-md bg-[#F8FAFC] text-[#0F172A] font-bold text-center focus:bg-white focus:border-[#D4AF37] focus:outline-none"
                      />
                    ) : (
                      <span className="font-mono font-semibold text-[#0F172A]">{v.stock}</span>
                    )}
                  </td>

                  {/* Reserved Hold */}
                  <td className="py-2.5 px-3 text-center font-mono">
                    {reserved > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-semibold bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-xs">
                        <Clock className="w-3 h-3 text-amber-600" />
                        <span>{reserved} held</span>
                      </span>
                    ) : (
                      <span className="text-slate-400">0</span>
                    )}
                  </td>

                  {/* Available to Sell */}
                  <td className="py-2.5 px-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-xs font-semibold font-mono text-[11px] ${
                        available === 0
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : available <= 2
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      {available} avail
                    </span>
                  </td>

                  {/* Adjust Action */}
                  <td className="py-2.5 px-3 text-right">
                    {isEditing ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <input
                          type="text"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="Audit reason..."
                          className="w-36 px-2 py-0.5 text-[11px] border border-[#E2E8F0] rounded-md bg-[#F8FAFC] text-[#0F172A] focus:bg-white focus:border-[#D4AF37] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSave(v.id)}
                          disabled={saving}
                          className="p-1 text-emerald-700 hover:bg-emerald-50 border border-emerald-200 rounded-md transition-colors"
                          title="Save count"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-md transition-colors"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(v)}
                        className="admin-btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Adjust</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

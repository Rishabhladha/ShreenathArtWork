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
        <div className="p-3 bg-[#FAF0F0] border border-[#D9B5B5] rounded-xs text-xs text-[#8C2B2B]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#D9CDB8] rounded-md overflow-hidden shadow-2xs">
        <table className="w-full text-xs text-left">
          <thead className="bg-[#FBF8F3] text-[#1A1613] border-b border-[#D9CDB8] font-mono">
            <tr>
              <th className="py-2.5 px-3 font-semibold">Artwork Title</th>
              <th className="py-2.5 px-3 font-semibold">SKU</th>
              <th className="py-2.5 px-3 font-semibold">Size / Frame</th>
              <th className="py-2.5 px-3 font-semibold">Price</th>
              <th className="py-2.5 px-3 font-semibold text-center">Physical Stock</th>
              <th className="py-2.5 px-3 font-semibold text-center">Reserved Hold</th>
              <th className="py-2.5 px-3 font-semibold text-center">Available to Sell</th>
              <th className="py-2.5 px-3 font-semibold text-right">Adjust Stock</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDE6DA]">
            {variants.map((v) => {
              const isEditing = editingId === v.id;
              const reserved = v.reserved || 0;
              const available = Math.max(0, v.stock - reserved);

              return (
                <tr key={v.id} className="hover:bg-[#FBF8F3]/60 transition-colors">
                  <td className="py-2.5 px-3 font-medium text-[#1A1613]">
                    <Link
                      href={`/product/${v.product.slug}`}
                      target="_blank"
                      className="hover:text-[#B58A3C] hover:underline"
                    >
                      {v.product.title}
                    </Link>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[#8A8175]">{v.sku}</td>
                  <td className="py-2.5 px-3 text-[#5C554C]">
                    {v.size} • {v.frame}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-[#1A1613] font-mono">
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
                        className="w-16 px-1.5 py-0.5 border border-[#D9CDB8] rounded-xs bg-[#FBF8F3] text-[#1A1613] font-bold text-center"
                      />
                    ) : (
                      <span className="font-mono font-semibold text-[#1A1613]">{v.stock}</span>
                    )}
                  </td>

                  {/* Reserved Hold */}
                  <td className="py-2.5 px-3 text-center font-mono">
                    {reserved > 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#B7791F] font-semibold bg-[#B7791F]/10 px-2 py-0.5 rounded-xs">
                        <Clock className="w-3 h-3" />
                        <span>{reserved} held</span>
                      </span>
                    ) : (
                      <span className="text-[#8A8175]">0</span>
                    )}
                  </td>

                  {/* Available to Sell */}
                  <td className="py-2.5 px-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-xs font-semibold font-mono text-[11px] ${
                        available === 0
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : available <= 2
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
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
                          className="w-36 px-1.5 py-0.5 text-[11px] border border-[#D9CDB8] rounded-xs bg-[#FBF8F3]"
                        />
                        <button
                          type="button"
                          onClick={() => handleSave(v.id)}
                          disabled={saving}
                          className="p-1 text-[#4F6B57] hover:bg-[#EDE6DA] rounded-xs"
                          title="Save count"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1 text-[#A63A2B] hover:bg-rose-50 rounded-xs"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(v)}
                        className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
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

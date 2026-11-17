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

      <div className="ledger-table-container">
        <table className="ledger-table">
          <thead>
            <tr>
              <th>Artwork Title</th>
              <th>SKU</th>
              <th>Size / Frame</th>
              <th>Price</th>
              <th className="text-center">Physical Stock</th>
              <th className="text-center">Reserved Hold</th>
              <th className="text-center">Available to Sell</th>
              <th className="text-right">Adjust Stock</th>
            </tr>
          </thead>
          <tbody>
            {variants.map((v) => {
              const isEditing = editingId === v.id;
              const reserved = v.reserved || 0;
              const available = Math.max(0, v.stock - reserved);

              return (
                <tr key={v.id}>
                  <td className="font-medium text-[var(--ink-dark)]">
                    <Link
                      href={`/product/${v.product.slug}`}
                      target="_blank"
                      className="hover:text-[var(--gold)] hover:underline transition-colors"
                    >
                      {v.product.title}
                    </Link>
                  </td>
                  <td className="font-mono text-[var(--ink-soft)] font-mono-data">{v.sku}</td>
                  <td className="text-[var(--ink-mid)]">
                    {v.size} • {v.frame}
                  </td>
                  <td className="font-medium text-[var(--ink-dark)] font-mono-data">
                    {formatPrice(v.price)}
                  </td>

                  {/* Physical Stock */}
                  <td className="text-center font-mono-data">
                    {isEditing ? (
                      <input
                        type="number"
                        min={0}
                        value={editStock}
                        onChange={(e) => setEditStock(parseInt(e.target.value || '0', 10))}
                        className="w-16 px-1.5 py-0.5 border border-[var(--edge-strong)] rounded-md bg-[var(--surface)] text-[var(--ink-dark)] font-bold text-center focus:border-[var(--gold)] focus:outline-none"
                      />
                    ) : (
                      <span className="font-semibold text-[var(--ink-dark)]">{v.stock}</span>
                    )}
                  </td>

                  {/* Reserved Hold */}
                  <td className="text-center font-mono-data">
                    {reserved > 0 ? (
                      <span className="stamp-badge bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800">
                        <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span>{reserved} held</span>
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">0</span>
                    )}
                  </td>

                  {/* Available to Sell */}
                  <td className="text-center">
                    <span
                      className={`stamp-badge font-mono-data ${
                        available === 0
                          ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                          : available <= 2
                          ? 'bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                      }`}
                    >
                      {available} avail
                    </span>
                  </td>

                  {/* Adjust Action */}
                  <td className="text-right">
                    {isEditing ? (
                      <div className="flex items-center justify-end gap-1.5">
                        <input
                          type="text"
                          value={editReason}
                          onChange={(e) => setEditReason(e.target.value)}
                          placeholder="Audit reason..."
                          className="w-36 px-2 py-0.5 text-[11px] border border-[var(--edge-strong)] rounded-md bg-[var(--surface)] text-[var(--ink-dark)] focus:border-[var(--gold)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSave(v.id)}
                          disabled={saving}
                          className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 rounded-md transition-colors"
                          title="Save count"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="p-1 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-rose-300 dark:border-rose-800 rounded-md transition-colors"
                          title="Cancel"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startEdit(v)}
                        className="btn btn-ghost text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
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

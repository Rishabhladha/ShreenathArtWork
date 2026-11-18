'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatPrice } from '@/lib/money';
import { StatusBadge } from '@/components/admin/StatusBadge';
import {
  Warehouse,
  Search,
  Edit2,
  Check,
  X,
  AlertTriangle,
  History,
  CheckCircle2,
  ExternalLink,
  PlusCircle,
} from 'lucide-react';

interface InventoryVariant {
  id: string;
  sku: string;
  size: string;
  frame: string;
  price: number;
  stock: number;
  product: {
    id: string;
    title: string;
    slug: string;
    images?: Array<{ url: string }>;
  };
}

interface StockAuditLog {
  id: string;
  adminEmail: string;
  action: string;
  details?: string | null;
  createdAt: string | Date;
}

interface AdminInventoryManagerProps {
  initialVariants: InventoryVariant[];
  auditLogs?: StockAuditLog[];
}

const ADJUSTMENT_REASONS = [
  'Physical workshop recount',
  'Restock shipment from Nathdwara studio',
  'Damaged in handling / transit write-off',
  'Customer exchange / return inspection',
  'Art fair / exhibition reservation',
  'Other administrative count adjustment',
];

export function AdminInventoryManager({
  initialVariants,
  auditLogs = [],
}: AdminInventoryManagerProps) {
  const [variants, setVariants] = useState<InventoryVariant[]>(initialVariants);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'OUT' | 'LOW' | 'HEALTHY'>('ALL');
  const [activeTab, setActiveTab] = useState<'INVENTORY' | 'LOGS'>('INVENTORY');

  // Adjustment Modal state
  const [selectedVariant, setSelectedVariant] = useState<InventoryVariant | null>(null);
  const [newStockInput, setNewStockInput] = useState<number>(0);
  const [selectedReason, setSelectedReason] = useState<string>(ADJUSTMENT_REASONS[0]);
  const [customReason, setCustomReason] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const openAdjustModal = (v: InventoryVariant) => {
    setError(null);
    setSelectedVariant(v);
    setNewStockInput(v.stock);
    setSelectedReason(ADJUSTMENT_REASONS[0]);
    setCustomReason('');
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVariant) return;

    setSaving(true);
    setError(null);

    const finalReason = selectedReason === 'Other administrative count adjustment' && customReason.trim()
      ? customReason.trim()
      : selectedReason;

    try {
      const res = await fetch('/api/admin/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variantId: selectedVariant.id,
          newStock: newStockInput,
          reason: finalReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to adjust stock');

      setVariants((prev) =>
        prev.map((v) => (v.id === selectedVariant.id ? { ...v, stock: newStockInput } : v))
      );
      setSuccess(`Updated stock for ${selectedVariant.product.title} (${selectedVariant.size}) to ${newStockInput}`);
      setTimeout(() => setSuccess(null), 4000);
      setSelectedVariant(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error adjusting stock');
    } finally {
      setSaving(false);
    }
  };

  const filteredVariants = variants.filter((v) => {
    if (stockFilter === 'OUT' && v.stock > 0) return false;
    if (stockFilter === 'LOW' && (v.stock > 2 || v.stock === 0)) return false;
    if (stockFilter === 'HEALTHY' && v.stock <= 2) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchTitle = v.product.title.toLowerCase().includes(q);
      const matchSku = v.sku.toLowerCase().includes(q);
      const matchSize = v.size.toLowerCase().includes(q);
      if (!matchTitle && !matchSku && !matchSize) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3.5 rounded-xl text-xs flex items-center gap-2" style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626' }}>
          <AlertTriangle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-3.5 rounded-xl text-xs flex items-center gap-2" style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', color: '#059669' }}>
          <CheckCircle2 size={15} className="shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Tabs & Search Strip (FundsRoom style) */}
      <div className="card flex flex-col md:flex-row items-center justify-between gap-3 p-3">
        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            onClick={() => setActiveTab('INVENTORY')}
            className="stamp-badge cursor-pointer transition-all"
            style={{
              background: activeTab === 'INVENTORY' ? 'var(--violet)' : 'var(--navy-light)',
              color: activeTab === 'INVENTORY' ? '#FFFFFF' : 'var(--ink-mid)',
              borderColor: activeTab === 'INVENTORY' ? 'var(--violet)' : 'var(--edge)',
              padding: '6px 14px',
              fontSize: '12px',
            }}
          >
            <Warehouse size={13} className="mr-1 inline" />
            <span>Active Stock Levels</span>
          </button>

          <button
            onClick={() => setActiveTab('LOGS')}
            className="stamp-badge cursor-pointer transition-all"
            style={{
              background: activeTab === 'LOGS' ? 'var(--violet)' : 'var(--navy-light)',
              color: activeTab === 'LOGS' ? '#FFFFFF' : 'var(--ink-mid)',
              borderColor: activeTab === 'LOGS' ? 'var(--violet)' : 'var(--edge)',
              padding: '6px 14px',
              fontSize: '12px',
            }}
          >
            <History size={13} className="mr-1 inline" />
            <span>Stock Movement Logs ({auditLogs.length})</span>
          </button>
        </div>

        {activeTab === 'INVENTORY' && (
          <div className="flex items-center gap-2.5 w-full md:w-auto flex-wrap">
            {/* Search Input */}
            <div className="relative flex-1 md:w-72">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                style={{ color: 'var(--ink-muted)' }}
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search artwork name, SKU, size..."
                className="field-input text-xs"
                style={{ paddingLeft: '32px' }}
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1">
              {(['ALL', 'LOW', 'OUT'] as const).map((filterOption) => (
                <button
                  key={filterOption}
                  onClick={() => setStockFilter(filterOption)}
                  className="stamp-badge cursor-pointer text-[11px] py-1 px-2.5 transition-colors"
                  style={{
                    background: stockFilter === filterOption ? 'var(--ink-dark)' : 'var(--navy-light)',
                    color: stockFilter === filterOption ? '#FFFFFF' : 'var(--ink-mid)',
                    borderColor: stockFilter === filterOption ? 'var(--ink-dark)' : 'var(--edge)',
                  }}
                >
                  {filterOption === 'ALL' ? 'All' : filterOption === 'LOW' ? 'Low Stock' : 'Out of Stock'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {activeTab === 'INVENTORY' ? (
        /* Inventory Table matching FundsRoom .ledger-table */
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Artwork Description</th>
                  <th>SKU</th>
                  <th>Size & Framing</th>
                  <th className="text-right">Unit Price</th>
                  <th className="text-center">Status</th>
                  <th className="text-center">Stock Count</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredVariants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                      No inventory variants found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredVariants.map((v) => {
                    const statusTag = v.stock === 0 ? 'OUT_OF_STOCK' : v.stock <= 2 ? 'LOW_STOCK' : 'IN_STOCK';

                    return (
                      <tr key={v.id}>
                        {/* Title & Preview */}
                        <td>
                          <div className="flex items-center gap-3">
                            {v.product.images?.[0]?.url && (
                              <div className="relative w-8 h-10 rounded overflow-hidden shrink-0" style={{ border: '1px solid var(--edge)' }}>
                                <Image
                                  src={v.product.images[0].url}
                                  alt={v.product.title}
                                  fill
                                  className="object-cover"
                                />
                              </div>
                            )}
                            <div>
                              <Link
                                href={`/product/${v.product.slug}`}
                                target="_blank"
                                className="font-semibold block text-xs hover:underline"
                                style={{ color: 'var(--ink-dark)' }}
                              >
                                {v.product.title}
                              </Link>
                              <span className="text-[10px] flex items-center gap-1" style={{ color: 'var(--ink-muted)' }}>
                                <span>Live Storefront</span>
                                <ExternalLink size={9} />
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* SKU */}
                        <td>
                          <span className="font-mono text-xs font-semibold" style={{ color: 'var(--ink-soft)' }}>
                            {v.sku}
                          </span>
                        </td>

                        {/* Size & Frame */}
                        <td>
                          <div className="font-medium text-xs" style={{ color: 'var(--ink-dark)' }}>{v.size}</div>
                          <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>{v.frame || 'Standard Frame'}</div>
                        </td>

                        {/* Price */}
                        <td className="text-right">
                          <span className="font-mono font-bold text-xs" style={{ color: 'var(--ink-dark)' }}>
                            {formatPrice(v.price)}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="text-center">
                          <StatusBadge status={statusTag} />
                        </td>

                        {/* Stock Count */}
                        <td className="text-center">
                          <span
                            className="font-mono font-bold text-sm px-2.5 py-0.5 rounded-md inline-block"
                            style={{
                              background: v.stock === 0 ? '#FEF2F2' : v.stock <= 2 ? '#FFFBEB' : '#ECFDF5',
                              color: v.stock === 0 ? '#DC2626' : v.stock <= 2 ? '#D97706' : '#059669',
                              border: `1px solid ${v.stock === 0 ? '#FECACA' : v.stock <= 2 ? '#FDE68A' : '#A7F3D0'}`,
                            }}
                          >
                            {v.stock}
                          </span>
                        </td>

                        {/* Action */}
                        <td className="text-right">
                          <button
                            type="button"
                            onClick={() => openAdjustModal(v)}
                            className="btn btn-ghost text-xs py-1 px-2.5 gap-1"
                          >
                            <Edit2 size={11} />
                            <span>Adjust</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Stock Movement Log Table matching FundsRoom */
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Admin / User</th>
                  <th>Action</th>
                  <th>Audit Reasoning & Detail</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-12 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                      No stock movement audit records recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td>
                        <span className="font-mono text-xs" style={{ color: 'var(--ink-soft)' }}>
                          {new Date(log.createdAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </td>
                      <td>
                        <span className="font-medium text-xs" style={{ color: 'var(--ink-dark)' }}>{log.adminEmail}</span>
                      </td>
                      <td>
                        <span className="stamp-badge text-[10px] py-0.5 px-2" style={{ background: '#E0F2FE', color: '#2563EB', borderColor: '#BAE6FD' }}>
                          {log.action}
                        </span>
                      </td>
                      <td>
                        <span className="text-xs font-mono" style={{ color: 'var(--ink-soft)' }}>
                          {log.details || '—'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Adjust Stock Modal / Drawer */}
      {selectedVariant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="card w-full max-w-md p-6 space-y-4 shadow-xl drawer-panel" style={{ background: '#FFFFFF' }}>
            <div className="flex items-center justify-between pb-3" style={{ borderBottom: '1px solid var(--edge)' }}>
              <div>
                <h3 className="font-display font-semibold text-base" style={{ color: 'var(--ink-dark)' }}>
                  Adjust Stock Quantity
                </h3>
                <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--ink-soft)' }}>
                  {selectedVariant.product.title} ({selectedVariant.size})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVariant(null)}
                className="p-1 rounded transition-colors"
                style={{ color: 'var(--ink-muted)' }}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-dark)' }}>
                  New Stock Count (Units)
                </label>
                <input
                  type="number"
                  min="0"
                  max="9999"
                  value={newStockInput}
                  onChange={(e) => setNewStockInput(parseInt(e.target.value, 10) || 0)}
                  className="field-input font-mono font-bold text-base"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-dark)' }}>
                  Audit Adjustment Reason
                </label>
                <select
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value)}
                  className="field-input text-xs"
                >
                  {ADJUSTMENT_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              {selectedReason === 'Other administrative count adjustment' && (
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--ink-dark)' }}>
                    Specify Custom Reason
                  </label>
                  <input
                    type="text"
                    value={customReason}
                    onChange={(e) => setCustomReason(e.target.value)}
                    placeholder="Enter reason for audit record..."
                    className="field-input text-xs"
                    required
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3" style={{ borderTop: '1px solid var(--edge)' }}>
                <button
                  type="button"
                  onClick={() => setSelectedVariant(null)}
                  className="btn btn-ghost text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn btn-primary text-xs"
                >
                  {saving ? 'Saving...' : 'Confirm Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

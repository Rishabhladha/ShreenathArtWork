'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/lib/money';
import {
  RotateCcw,
  CheckCircle2,
  Clock,
  Truck,
  ArrowRight,
  AlertCircle,
  Package,
  DollarSign,
  XCircle,
} from 'lucide-react';

interface ReturnRecord {
  id: string;
  orderId: string;
  status: 'REQUESTED' | 'APPROVED' | 'PICKED_UP' | 'RECEIVED' | 'REFUNDED' | 'REJECTED';
  reason: string;
  refundAmount?: number | null;
  adminResponse?: string | null;
  customerPhotos: string[];
  createdAt: string;
  order: {
    orderNumber: string;
    total: number;
    paymentMethod: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
  };
  items: Array<{
    id: string;
    quantity: number;
    orderItem: {
      titleSnapshot: string;
      sizeSnapshot: string;
      frameSnapshot: string;
      subtotal: number;
    };
  }>;
}

export default function AdminReturnsPage() {
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const url =
      activeFilter === 'ALL'
        ? '/api/admin/returns'
        : `/api/admin/returns?status=${activeFilter}`;

    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (!ignore && data.returns) {
          setReturns(data.returns);
        }
      })
      .catch((err) => {
        console.error('Failed to load returns', err);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [activeFilter]);

  const loadReturns = async () => {
    try {
      const url =
        activeFilter === 'ALL'
          ? '/api/admin/returns'
          : `/api/admin/returns?status=${activeFilter}`;
      const res = await fetch(url);
      const data = await res.json();
      if (res.ok && data.returns) {
        setReturns(data.returns);
      }
    } catch (err) {
      console.error('Failed to load returns', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (id: string, action: string, extra?: Record<string, unknown>) => {
    setActionLoading(`${id}-${action}`);
    try {
      const res = await fetch('/api/admin/returns', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action, ...extra }),
      });
      const data = await res.json();
      if (res.ok) {
        loadReturns();
      } else {
        alert(data.error || 'Action failed');
      }
    } catch {
      alert('Network error');
    } finally {
      setActionLoading(null);
    }
  };

  const statusBadges: Record<string, string> = {
    REQUESTED: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800',
    APPROVED: 'bg-blue-50 text-blue-800 border-blue-300 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800',
    PICKED_UP: 'bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/40 dark:text-purple-400 dark:border-purple-800',
    RECEIVED: 'bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800',
    REFUNDED: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800',
    REJECTED: 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800',
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--edge)] pb-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[var(--gold)] font-mono font-semibold block">
            Quality Assurance & Concierge
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[var(--ink-dark)]">
            Artwork Returns & Refunds Queue
          </h1>
          <p className="text-xs text-[var(--ink-soft)] mt-1">
            Manage collector claims, arrange reverse pickup, verify temple art condition, and trigger payment gateway refunds.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        {['ALL', 'REQUESTED', 'APPROVED', 'PICKED_UP', 'RECEIVED', 'REFUNDED', 'REJECTED'].map(
          (status) => (
            <button
              key={status}
              type="button"
              onClick={() => setActiveFilter(status)}
              className={`px-3 py-1.5 rounded-md border transition-colors whitespace-nowrap font-medium ${
                activeFilter === status
                  ? 'bg-[#0B132B] dark:bg-[#E5C158] text-white dark:text-[#0B132B] border-[#0B132B] dark:border-[#E5C158] shadow-xs'
                  : 'bg-[var(--surface)] border-[var(--edge)] text-[var(--ink-soft)] hover:bg-[var(--surface-2)] hover:text-[var(--ink-dark)]'
              }`}
            >
              {status}
            </button>
          )
        )}
      </div>

      {/* Returns Queue Cards */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[var(--ink-muted)]">Loading returns queue...</div>
      ) : returns.length === 0 ? (
        <div className="card p-8 text-center space-y-2">
          <RotateCcw className="w-8 h-8 text-[var(--gold)] mx-auto opacity-70" />
          <h3 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
            No Return Claims Found
          </h3>
          <p className="text-xs text-[var(--ink-soft)]">
            There are no customer return claims under the &ldquo;{activeFilter}&rdquo; status filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {returns.map((ret) => (
            <div
              key={ret.id}
              className="card p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[var(--edge-subtle)] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif font-bold text-base text-[var(--ink-dark)]">
                      Order #{ret.order?.orderNumber}
                    </span>
                    <span
                      className={`stamp-badge ${
                        statusBadges[ret.status] || 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {ret.status}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                    Collector: <span className="font-medium text-[var(--ink-dark)]">{ret.order?.customerName}</span> •{' '}
                    {ret.order?.customerEmail} • +91 {ret.order?.customerPhone}
                  </p>
                  <p className="text-[11px] text-[var(--ink-muted)] mt-0.5 font-mono-data">
                    Claim Date: {new Date(ret.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="sm:text-right">
                  <span className="text-xs text-[var(--ink-muted)] block font-mono">Claimed Value</span>
                  <span className="font-serif text-lg font-bold text-[var(--ink-dark)] font-mono-data">
                    {formatPrice(ret.refundAmount || ret.order?.total || 0)}
                  </span>
                  <span className="text-[10px] text-[var(--ink-muted)] block font-mono">
                    Method: {ret.order?.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5 text-xs">
                <span className="font-semibold text-[var(--ink-muted)] uppercase text-[10px] tracking-wider">
                  Paintings Included in this Return:
                </span>
                <div className="divide-y divide-[var(--edge-subtle)] border border-[var(--edge)] rounded-md p-3 bg-[var(--surface-2)]">
                  {ret.items.map((i) => (
                    <div
                      key={i.id}
                      className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs text-[var(--ink-mid)]"
                    >
                      <span>
                        {i.orderItem?.titleSnapshot} ({i.orderItem?.sizeSnapshot} •{' '}
                        {i.orderItem?.frameSnapshot}) × {i.quantity}
                      </span>
                      <span className="font-mono font-semibold text-[var(--ink-dark)] font-mono-data">
                        {formatPrice(i.orderItem?.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customer Reason & Admin Note */}
              <div className="p-3 bg-[var(--surface-2)] border border-[var(--edge)] rounded-md space-y-1 text-xs">
                <p>
                  <span className="font-semibold text-[var(--ink-dark)]">Collector Reason:</span>{' '}
                  <span className="text-[var(--ink-mid)]">{ret.reason}</span>
                </p>
                {ret.adminResponse && (
                  <p className="pt-1 border-t border-[var(--edge)] text-emerald-800 dark:text-emerald-400">
                    <span className="font-semibold">Curator Note:</span> {ret.adminResponse}
                  </p>
                )}
              </div>

              {/* Action Buttons depending on status */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--edge-subtle)]">
                {ret.status === 'REQUESTED' && (
                  <>
                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => handleAction(ret.id, 'approve')}
                      className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve Reverse Pickup</span>
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => {
                        const reason = prompt('Enter rejection reason:');
                        if (reason) handleAction(ret.id, 'reject', { adminResponse: reason });
                      }}
                      className="btn btn-ghost text-xs py-1.5 px-3 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-300 dark:border-rose-800"
                    >
                      <span>Reject Claim</span>
                    </button>
                  </>
                )}

                {ret.status === 'APPROVED' && (
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleAction(ret.id, 'mark_picked_up')}
                    className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>Mark Handed Over to Courier</span>
                  </button>
                )}

                {ret.status === 'PICKED_UP' && (
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => handleAction(ret.id, 'mark_received')}
                    className="btn btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Mark Received at Studio (Restock)</span>
                  </button>
                )}

                {ret.status === 'RECEIVED' && (
                  <button
                    type="button"
                    disabled={actionLoading !== null}
                    onClick={() => {
                      if (
                        confirm(
                          `Confirm executing refund of ${formatPrice(
                            ret.refundAmount || ret.order?.total || 0
                          )} to customer?`
                        )
                      ) {
                        handleAction(ret.id, 'execute_refund');
                      }
                    }}
                    className="btn btn-success text-xs py-1.5 px-4 flex items-center gap-1.5"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Execute Payment Refund</span>
                  </button>
                )}

                {ret.status === 'REFUNDED' && (
                  <span className="stamp-badge bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Return and Refund Completed</span>
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

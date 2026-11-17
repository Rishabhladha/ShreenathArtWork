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
    REQUESTED: 'bg-amber-50 text-amber-800 border-amber-200',
    APPROVED: 'bg-blue-50 text-blue-800 border-blue-200',
    PICKED_UP: 'bg-purple-50 text-purple-800 border-purple-200',
    RECEIVED: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    REFUNDED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-800 border-rose-200',
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2E8F0] pb-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#D4AF37] font-mono font-semibold block">
            Quality Assurance & Concierge
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#0F172A]">
            Artwork Returns & Refunds Queue
          </h1>
          <p className="text-xs text-slate-500 mt-1">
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
                  ? 'bg-[#0B132B] text-white border-[#0B132B] shadow-xs'
                  : 'bg-white border-[#E2E8F0] text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              {status}
            </button>
          )
        )}
      </div>

      {/* Returns Queue Cards */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading returns queue...</div>
      ) : returns.length === 0 ? (
        <div className="admin-card p-8 text-center space-y-2">
          <RotateCcw className="w-8 h-8 text-[#D4AF37] mx-auto opacity-70" />
          <h3 className="font-serif text-base font-semibold text-[#0F172A]">
            No Return Claims Found
          </h3>
          <p className="text-xs text-slate-500">
            There are no customer return claims under the &ldquo;{activeFilter}&rdquo; status filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {returns.map((ret) => (
            <div
              key={ret.id}
              className="admin-card p-5 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#F1F5F9] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif font-bold text-base text-[#0F172A]">
                      Order #{ret.order?.orderNumber}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-xs border ${
                        statusBadges[ret.status] || 'bg-slate-100 text-slate-800 border-slate-200'
                      }`}
                    >
                      {ret.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Collector: <span className="font-medium text-[#0F172A]">{ret.order?.customerName}</span> •{' '}
                    {ret.order?.customerEmail} • +91 {ret.order?.customerPhone}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Claim Date: {new Date(ret.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="sm:text-right">
                  <span className="text-xs text-slate-400 block font-mono">Claimed Value</span>
                  <span className="font-serif text-lg font-bold text-[#0F172A]">
                    {formatPrice(ret.refundAmount || ret.order?.total || 0)}
                  </span>
                  <span className="text-[10px] text-slate-400 block font-mono">
                    Method: {ret.order?.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5 text-xs">
                <span className="font-semibold text-slate-400 uppercase text-[10px] tracking-wider">
                  Paintings Included in this Return:
                </span>
                <div className="divide-y divide-[#F1F5F9] border border-[#E2E8F0] rounded-md p-3 bg-[#F8FAFC]">
                  {ret.items.map((i) => (
                    <div
                      key={i.id}
                      className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs text-slate-600"
                    >
                      <span>
                        {i.orderItem?.titleSnapshot} ({i.orderItem?.sizeSnapshot} •{' '}
                        {i.orderItem?.frameSnapshot}) × {i.quantity}
                      </span>
                      <span className="font-mono font-semibold text-[#0F172A]">
                        {formatPrice(i.orderItem?.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customer Reason & Admin Note */}
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-md space-y-1 text-xs">
                <p>
                  <span className="font-semibold text-[#0F172A]">Collector Reason:</span>{' '}
                  <span className="text-slate-600">{ret.reason}</span>
                </p>
                {ret.adminResponse && (
                  <p className="pt-1 border-t border-[#E2E8F0] text-emerald-800">
                    <span className="font-semibold">Curator Note:</span> {ret.adminResponse}
                  </p>
                )}
              </div>

              {/* Action Buttons depending on status */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#F1F5F9]">
                {ret.status === 'REQUESTED' && (
                  <>
                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => handleAction(ret.id, 'approve')}
                      className="admin-btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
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
                      className="admin-btn-secondary text-xs py-1.5 px-3 text-rose-700 hover:bg-rose-50 border-rose-200"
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
                    className="admin-btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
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
                    className="admin-btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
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
                    className="py-1.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Execute Payment Refund</span>
                  </button>
                )}

                {ret.status === 'REFUNDED' && (
                  <span className="text-xs text-emerald-700 font-semibold flex items-center gap-1 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                    <CheckCircle2 className="w-4 h-4" />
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

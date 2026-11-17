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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#D9CDB8] pb-4">
        <div>
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Quality Assurance & Concierge
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A1613]">
            Artwork Returns & Refunds Queue
          </h1>
          <p className="text-xs text-[#5C554C] mt-1">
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
              className={`px-3 py-1.5 rounded-xs border transition-colors whitespace-nowrap font-medium ${
                activeFilter === status
                  ? 'bg-[#1A1613] text-white border-[#1A1613]'
                  : 'bg-white border-[#D9CDB8] text-[#5C554C] hover:border-[#1A1613]'
              }`}
            >
              {status}
            </button>
          )
        )}
      </div>

      {/* Returns Queue Cards */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[#8A8175]">Loading returns queue...</div>
      ) : returns.length === 0 ? (
        <div className="p-8 bg-white border border-[#D9CDB8] rounded-md text-center space-y-2">
          <RotateCcw className="w-8 h-8 text-[#B58A3C] mx-auto opacity-60" />
          <h3 className="font-serif text-base font-semibold text-[#1A1613]">
            No Return Claims Found
          </h3>
          <p className="text-xs text-[#5C554C]">
            There are no customer return claims under the &ldquo;{activeFilter}&rdquo; status filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {returns.map((ret) => (
            <div
              key={ret.id}
              className="p-5 bg-white border border-[#D9CDB8] rounded-md space-y-4 shadow-2xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-[#EDE6DA] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-serif font-bold text-base text-[#1A1613]">
                      Order #{ret.order?.orderNumber}
                    </span>
                    <span
                      className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-xs border ${
                        statusBadges[ret.status] || 'bg-stone-100 text-stone-800'
                      }`}
                    >
                      {ret.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C554C] mt-0.5">
                    Collector: <span className="font-medium text-[#1A1613]">{ret.order?.customerName}</span> •{' '}
                    {ret.order?.customerEmail} • +91 {ret.order?.customerPhone}
                  </p>
                  <p className="text-[11px] text-[#8A8175] mt-0.5">
                    Claim Date: {new Date(ret.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="sm:text-right">
                  <span className="text-xs text-[#8A8175] block font-mono">Claimed Value</span>
                  <span className="font-serif text-lg font-bold text-[#1A1613]">
                    {formatPrice(ret.refundAmount || ret.order?.total || 0)}
                  </span>
                  <span className="text-[10px] text-[#8A8175] block font-mono">
                    Method: {ret.order?.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-1.5 text-xs">
                <span className="font-semibold text-[#8A8175] uppercase text-[10px] tracking-wider">
                  Paintings Included in this Return:
                </span>
                <div className="divide-y divide-[#EDE6DA] border border-[#D9CDB8] rounded-xs p-3 bg-[#FBF8F3]">
                  {ret.items.map((i) => (
                    <div
                      key={i.id}
                      className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between text-xs"
                    >
                      <span>
                        {i.orderItem?.titleSnapshot} ({i.orderItem?.sizeSnapshot} •{' '}
                        {i.orderItem?.frameSnapshot}) × {i.quantity}
                      </span>
                      <span className="font-mono text-[#1A1613]">
                        {formatPrice(i.orderItem?.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Customer Reason & Admin Note */}
              <div className="p-3 bg-[#FBF8F3] border border-[#EDE6DA] rounded-xs space-y-1 text-xs">
                <p>
                  <span className="font-semibold text-[#1A1613]">Collector Reason:</span>{' '}
                  <span className="text-[#5C554C]">{ret.reason}</span>
                </p>
                {ret.adminResponse && (
                  <p className="pt-1 border-t border-[#EDE6DA] text-[#4F6B57]">
                    <span className="font-semibold">Curator Note:</span> {ret.adminResponse}
                  </p>
                )}
              </div>

              {/* Action Buttons depending on status */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#EDE6DA]">
                {ret.status === 'REQUESTED' && (
                  <>
                    <button
                      type="button"
                      disabled={actionLoading !== null}
                      onClick={() => handleAction(ret.id, 'approve')}
                      className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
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
                      className="btn-secondary text-xs py-1.5 px-3 text-[#A63A2B] hover:bg-rose-50"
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
                    className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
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
                    className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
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
                    className="btn-primary text-xs py-1.5 px-4 bg-[#4F6B57] hover:bg-[#3D5544] text-white flex items-center gap-1.5"
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>Execute Payment Refund</span>
                  </button>
                )}

                {ret.status === 'REFUNDED' && (
                  <span className="text-xs text-[#4F6B57] font-semibold flex items-center gap-1">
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

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/money';
import {
  RotateCcw,
  Package,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  ChevronRight,
  ShieldCheck,
  Plus,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';

interface ReturnRecord {
  id: string;
  orderId: string;
  status: 'REQUESTED' | 'APPROVED' | 'PICKED_UP' | 'RECEIVED' | 'REFUNDED' | 'REJECTED';
  reason: string;
  refundAmount?: number | null;
  adminResponse?: string | null;
  createdAt: string;
  order: {
    orderNumber: string;
    total: number;
    createdAt: string;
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

interface EligibleOrder {
  id: string;
  orderNumber: string;
  total: number;
  createdAt: string;
  items: Array<{
    id: string;
    titleSnapshot: string;
    sizeSnapshot: string;
    frameSnapshot: string;
    quantity: number;
    subtotal: number;
  }>;
}

export default function AccountReturnsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<EligibleOrder[]>([]);
  const [formOpen, setFormOpen] = useState(false);

  // Return request form state
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(PATHS.account.login('/account/returns'));
    }
  }, [status, router]);

  useEffect(() => {
    let ignore = false;
    if (status === 'authenticated') {
      Promise.all([fetch('/api/account/returns'), fetch('/api/account/orders')])
        .then(async ([returnsRes, ordersRes]) => {
          const returnsData = await returnsRes.json();
          const ordersData = await ordersRes.json();
          if (!ignore) {
            if (returnsRes.ok && returnsData.returns) setReturns(returnsData.returns);
            if (ordersRes.ok && ordersData.orders) setOrders(ordersData.orders);
          }
        })
        .catch((err) => {
          console.error('Failed to load returns data', err);
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    }
    return () => {
      ignore = true;
    };
  }, [status]);

  const loadData = async () => {
    try {
      // Fetch returns
      const returnsRes = await fetch('/api/account/returns');
      const returnsData = await returnsRes.json();
      if (returnsRes.ok && returnsData.returns) {
        setReturns(returnsData.returns);
      }

      // Fetch user's orders to populate eligible returns list
      const ordersRes = await fetch('/api/account/orders');
      const ordersData = await ordersRes.json();
      if (ordersRes.ok && ordersData.orders) {
        setOrders(ordersData.orders);
      }
    } catch (err) {
      console.error('Failed to load returns data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleOrderSelect = (orderId: string) => {
    setSelectedOrderId(orderId);
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      setSelectedItemIds(ord.items.map((i) => i.id));
    }
  };

  const handleItemToggle = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) {
      setFormError('Please select an order to return.');
      return;
    }
    if (selectedItemIds.length === 0) {
      setFormError('Please select at least one artwork piece to return.');
      return;
    }
    if (reason.trim().length < 10) {
      setFormError('Please explain the reason for return in detail (minimum 10 characters).');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch('/api/account/returns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: selectedOrderId,
          itemIds: selectedItemIds,
          reason: reason.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFormSuccess(data.message);
        setFormOpen(false);
        loadData();
      } else {
        setFormError(data.error || 'Failed to submit return request.');
      }
    } catch {
      setFormError('Network error occurred.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedOrder = orders.find((o) => o.id === selectedOrderId);

  if (status === 'loading' || loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-xs text-[#8A8175]">
        Loading your return requests...
      </div>
    );
  }

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-10 sm:py-14 text-[#1A1613]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between border-b border-[#D9CDB8] pb-4">
          <Link
            href={PATHS.account.profile}
            className="text-xs text-[#8A8175] hover:text-[#1A1613] flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Collector Profile</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setFormOpen(!formOpen);
              setFormSuccess(null);
            }}
            className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Request Artwork Return</span>
          </button>
        </div>

        <div>
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Gallery Service Guarantee
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1A1613] mt-1">
            Returns & Refund Requests ({returns.length})
          </h1>
          <p className="text-xs text-[#5C554C] mt-1 leading-relaxed">
            All artworks carry a 7-day transit damage and authenticity return window. We arrange reverse pickup and provide full refunds or replacements.
          </p>
        </div>

        {formSuccess && (
          <div className="p-4 bg-[#4F6B57]/10 border border-[#4F6B57] rounded-sm text-xs text-[#4F6B57] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{formSuccess}</span>
          </div>
        )}

        {/* New Return Request Form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="p-6 bg-white border border-[#B58A3C] rounded-md space-y-5 shadow-sm animate-in fade-in duration-200"
          >
            <h2 className="font-serif text-base font-semibold text-[#1A1613]">
              Submit a Return Request
            </h2>

            {formError && (
              <div className="p-3 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-xs text-xs text-[#A63A2B] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Select Order */}
            <div>
              <label className="block text-xs font-medium text-[#1A1613] mb-1">
                Select Artwork Order *
              </label>
              {orders.length === 0 ? (
                <p className="text-xs text-[#8A8175]">No recent orders found for this account.</p>
              ) : (
                <select
                  value={selectedOrderId}
                  onChange={(e) => handleOrderSelect(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
                >
                  <option value="">-- Choose Order to Return --</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} ({formatPrice(o.total)} •{' '}
                      {new Date(o.createdAt).toLocaleDateString('en-IN')})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Choose Items */}
            {selectedOrder && (
              <div className="space-y-2">
                <span className="block text-xs font-medium text-[#1A1613]">
                  Select Paintings to Return *
                </span>
                <div className="space-y-2 border border-[#D9CDB8] rounded-xs p-3 bg-[#FBF8F3]">
                  {selectedOrder.items.map((item) => {
                    const isChecked = selectedItemIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className="flex items-center justify-between text-xs cursor-pointer select-none py-1"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleItemToggle(item.id)}
                            className="w-4 h-4 text-[#B58A3C] rounded-xs border-[#D9CDB8] focus-ring"
                          />
                          <span className="font-medium text-[#1A1613]">
                            {item.titleSnapshot} ({item.sizeSnapshot} • {item.frameSnapshot})
                          </span>
                        </div>
                        <span className="font-mono text-[#5C554C]">
                          {formatPrice(item.subtotal)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reason Text */}
            <div>
              <label className="block text-xs font-medium text-[#1A1613] mb-1">
                Reason for Return (e.g. Frame transit damage, Canvas crease, Dissatisfaction with tone) *
              </label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Please describe the issue in detail. If frame or glass is damaged, our team will request unboxing photos."
                className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#EDE6DA]">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="btn-secondary text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedOrderId}
                className="btn-primary text-xs py-2 px-6 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Return Request'}
              </button>
            </div>
          </form>
        )}

        {/* Existing Returns List */}
        {returns.length === 0 && !formOpen ? (
          <div className="p-8 bg-white border border-[#D9CDB8] rounded-md text-center space-y-3">
            <RotateCcw className="w-8 h-8 text-[#B58A3C] mx-auto" />
            <h3 className="font-serif text-lg font-semibold text-[#1A1613]">
              No Returns on Record
            </h3>
            <p className="text-xs text-[#5C554C] max-w-sm mx-auto">
              You do not have any open return or replacement requests. If you received a damaged artwork, you can submit a return claim above.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {returns.map((ret) => {
              const statusColors: Record<string, string> = {
                REQUESTED: 'bg-[#B7791F]/10 text-[#B7791F] border-[#B7791F]/30',
                APPROVED: 'bg-[#4F6B57]/10 text-[#4F6B57] border-[#4F6B57]/30',
                PICKED_UP: 'bg-[#1F2A4D]/10 text-[#1F2A4D] border-[#1F2A4D]/30',
                RECEIVED: 'bg-[#1F2A4D]/10 text-[#1F2A4D] border-[#1F2A4D]/30',
                REFUNDED: 'bg-[#4F6B57]/15 text-[#4F6B57] border-[#4F6B57]',
                REJECTED: 'bg-[#A63A2B]/10 text-[#A63A2B] border-[#A63A2B]/30',
              };

              return (
                <div
                  key={ret.id}
                  className="p-5 bg-white border border-[#D9CDB8] rounded-md space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EDE6DA] pb-3">
                    <div>
                      <span className="text-xs text-[#8A8175] font-mono">
                        Order #{ret.order?.orderNumber}
                      </span>
                      <p className="text-xs text-[#5C554C]">
                        Requested on {new Date(ret.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-xs border font-mono ${
                          statusColors[ret.status] || 'bg-[#EDE6DA] text-[#1A1613]'
                        }`}
                      >
                        {ret.status}
                      </span>
                      {ret.refundAmount ? (
                        <span className="text-xs font-semibold text-[#1A1613] font-mono">
                          Refund: {formatPrice(ret.refundAmount)}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Items returned */}
                  <div className="space-y-1.5 text-xs">
                    <span className="font-semibold text-[#8A8175] uppercase text-[10px] tracking-wider">
                      Paintings
                    </span>
                    {ret.items.map((i) => (
                      <p key={i.id} className="text-[#1A1613]">
                        • {i.orderItem?.titleSnapshot} ({i.orderItem?.sizeSnapshot} •{' '}
                        {i.orderItem?.frameSnapshot})
                      </p>
                    ))}
                  </div>

                  {/* Reason & Curator Response */}
                  <div className="p-3 bg-[#FBF8F3] rounded-xs border border-[#EDE6DA] space-y-1 text-xs">
                    <p className="text-[#5C554C]">
                      <span className="font-semibold text-[#1A1613]">Reason:</span> {ret.reason}
                    </p>
                    {ret.adminResponse && (
                      <p className="text-[#4F6B57] pt-1 border-t border-[#EDE6DA]">
                        <span className="font-semibold">Curator Response:</span>{' '}
                        {ret.adminResponse}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

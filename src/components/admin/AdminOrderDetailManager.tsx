'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import {
  ArrowLeft,
  Printer,
  Truck,
  DollarSign,
  Ban,
  Save,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShieldCheck,
} from 'lucide-react';

interface OrderItemRecord {
  id: string;
  titleSnapshot: string;
  sizeSnapshot: string;
  frameSnapshot: string;
  priceSnapshot: number;
  subtotal: number;
  quantity: number;
}

interface StatusHistoryRecord {
  id: string;
  status: string;
  note?: string | null;
  changedBy: string;
  createdAt: string | Date;
}

interface PaymentRecord {
  id: string;
  provider: string;
  providerPaymentId?: string | null;
  status: string;
  method?: string | null;
  amount: number;
  createdAt: string | Date;
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  orderNotes?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  internalNotes?: string | null;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  createdAt: string | Date;
  items: OrderItemRecord[];
  statusHistory: StatusHistoryRecord[];
  payments: PaymentRecord[];
}

interface AddressData {
  customerName?: string;
  customerPhone?: string;
  addressLine1?: string;
  addressLine2?: string;
  landmark?: string;
  city?: string;
  state?: string;
  postalCode?: string;
}

export function AdminOrderDetailManager({ order }: { order: OrderDetail }) {
  const router = useRouter();

  const [status, setStatus] = useState(order.status);
  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [internalNotes, setInternalNotes] = useState(order.internalNotes || '');
  const [refundAmount, setRefundAmount] = useState(order.total);
  const [refundReason, setRefundReason] = useState('Customer return or cancellation');

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  let addressData: AddressData = {};
  try {
    addressData = JSON.parse(order.shippingAddress);
  } catch {
    // Keep empty
  }

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(PATHS.api.admin.order(order.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          status,
          courierName,
          trackingNumber,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update order status');

      setMessage('Order fulfillment lifecycle status updated.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating status');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkCodPaid = async () => {
    if (!confirm('Confirm marking this COD order as Delivered and Paid?')) return;
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(PATHS.api.admin.order(order.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_cod_paid' }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to mark COD paid');

      setMessage('COD order marked as Paid and Delivered.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating COD status');
    } finally {
      setLoading(false);
    }
  };

  const handleIssueRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirm(`Confirm issuing refund of ${formatPrice(refundAmount)} for this order?`)) return;

    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(PATHS.api.admin.order(order.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'issue_refund',
          refundAmount,
          reason: refundReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to execute refund');

      setMessage(`Refund processed successfully. ID: ${data.refund?.refundId}`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error processing refund');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(PATHS.api.admin.order(order.id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_notes', internalNotes }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save notes');

      setMessage('Internal notes saved.');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error saving notes');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Top Bar with Printable Packing Slip Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--edge)] pb-4 no-print">
        <div className="flex items-center gap-3">
          <Link
            href={PATHS.admin.orders}
            className="p-1.5 rounded-md border border-[var(--edge)] hover:border-[var(--ink-dark)] text-[var(--ink-soft)] hover:text-[var(--ink-dark)] bg-[var(--surface)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-xl sm:text-2xl font-bold text-[var(--ink-dark)]">
                Order #{order.orderNumber}
              </h1>
              <span className="stamp-badge bg-indigo-50 text-indigo-700 border-indigo-300 dark:bg-indigo-950/40 dark:text-indigo-400 dark:border-indigo-800 font-mono">
                {order.status}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-soft)] mt-0.5 font-mono-data">
              Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5 text-[var(--gold)]" />
            <span>Print Workshop Packing Slip</span>
          </button>
        </div>
      </div>

      {message && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-800 rounded-md text-xs text-emerald-800 dark:text-emerald-400 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-300 dark:bg-rose-950/40 dark:border-rose-800 rounded-md text-xs text-rose-800 dark:text-rose-400 flex items-center gap-2 no-print">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Printable Workshop Packing Slip Header (Shown in Print) */}
      <div className="hidden print:block p-6 border-b-2 border-black space-y-2">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-xl font-bold font-serif">SHREENATH ART WORK</h2>
            <p className="text-xs">Nathdwara Haveli Studio, Opposite Temple Gate, Rajasthan 313301</p>
            <p className="text-xs">Workshop Dispatch Packing Slip • Ph: 9079901405</p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold font-mono">ORDER #{order.orderNumber}</p>
            <p className="text-xs">Date: {new Date(order.createdAt).toLocaleDateString('en-IN')}</p>
            <p className="text-xs font-semibold">
              Courier: {order.courierName || 'Pending'} | AWB: {order.trackingNumber || 'Pending'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column (2 Cols): Items, Customer Address, Timeline */}
        <div className="lg:col-span-2 space-y-6">
          {/* Ordered Artworks */}
          <div className="card p-6 space-y-4">
            <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
              Ordered Paintings ({order.items.length})
            </h2>

            <div className="divide-y divide-[var(--edge-subtle)]">
              {order.items.map((i: OrderItemRecord) => (
                <div key={i.id} className="py-3 flex justify-between items-start text-xs text-[var(--ink-mid)]">
                  <div>
                    <p className="font-semibold text-sm text-[var(--ink-dark)]">{i.titleSnapshot}</p>
                    <p className="mt-0.5 text-[var(--ink-soft)]">
                      Size: {i.sizeSnapshot} | Framing: {i.frameSnapshot}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] font-mono font-mono-data">
                      Unit price: {formatPrice(i.priceSnapshot)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-sm text-[var(--ink-dark)] font-mono font-mono-data">
                      {formatPrice(i.subtotal)}
                    </p>
                    <p className="text-[11px] text-[var(--ink-muted)] font-mono font-mono-data">Qty: {i.quantity}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[var(--edge)] pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--ink-mid)]">
                <span>Artwork Subtotal</span>
                <span className="font-mono font-mono-data">{formatPrice(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discount</span>
                  <span className="font-mono font-mono-data">- {formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[var(--ink-mid)]">
                <span>Insured Wooden Crate Transit</span>
                <span className="font-mono font-mono-data">
                  {order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}
                </span>
              </div>
              <div className="border-t border-[var(--edge)] pt-2 flex justify-between font-bold text-sm text-[var(--ink-dark)]">
                <span>Total Amount</span>
                <span className="font-serif text-[var(--gold)] font-semibold font-mono-data">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Customer Shipping Address & Order Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="card p-5 space-y-2 text-xs">
              <h3 className="font-serif font-semibold text-sm text-[var(--ink-dark)]">Collector Shipping Destination</h3>
              <p className="font-medium text-[var(--ink-dark)]">
                {addressData.customerName || order.customerName}
              </p>
              <p className="text-[var(--ink-mid)] leading-relaxed">
                {addressData.addressLine1}
                {addressData.addressLine2 ? `, ${addressData.addressLine2}` : ''}
                {addressData.landmark ? `, Near ${addressData.landmark}` : ''}
                <br />
                {addressData.city}, {addressData.state} - {addressData.postalCode}
              </p>
              <p className="text-[var(--ink-muted)] font-mono font-mono-data pt-1">
                Ph: +91 {addressData.customerPhone || order.customerPhone}
              </p>
              <p className="text-[var(--ink-muted)]">{order.customerEmail}</p>
            </div>

            <div className="card p-5 space-y-2 text-xs">
              <h3 className="font-serif font-semibold text-sm text-[var(--ink-dark)]">Collector Delivery Notes</h3>
              <p className="text-[var(--ink-mid)] italic leading-relaxed">
                {order.orderNotes || 'No special packaging notes left by collector.'}
              </p>
            </div>
          </div>

          {/* Audit History Timeline */}
          <div className="card p-5 space-y-3 no-print">
            <h3 className="font-serif font-semibold text-sm text-[var(--ink-dark)]">
              Audit Trail & Status History
            </h3>
            <div className="space-y-2.5 text-xs">
              {order.statusHistory.map((h) => (
                <div key={h.id} className="flex items-start gap-3 border-l-2 border-[var(--gold)] pl-3 py-1">
                  <div>
                    <span className="font-semibold text-[var(--ink-dark)] font-mono font-mono-data">{h.status}</span>
                    <p className="text-[var(--ink-mid)] text-[11px]">{h.note}</p>
                    <span className="text-[10px] text-[var(--ink-muted)] font-mono-data">
                      {new Date(h.createdAt).toLocaleString('en-IN')} by {h.changedBy}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Actions (Status Update, COD Paid, Refunds, Notes) */}
        <div className="space-y-6 no-print">
          {/* Status Update Form */}
          <div className="card p-5 space-y-4">
            <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
              Fulfillment Lifecycle
            </h2>

            <form onSubmit={handleUpdateStatus} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="block text-[var(--ink-soft)] font-medium">Order Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="field-input"
                >
                  <option value="CONFIRMED">CONFIRMED (In Workshop Queue)</option>
                  <option value="PROCESSING">PROCESSING (Framing & Varnishing)</option>
                  <option value="PACKED">PACKED (In Wooden Crate)</option>
                  <option value="SHIPPED">SHIPPED (Handed to Courier)</option>
                  <option value="OUT_FOR_DELIVERY">OUT_FOR_DELIVERY (With Local Courier)</option>
                  <option value="DELIVERED">DELIVERED (Delivered to Collector)</option>
                  <option value="CANCELLED">CANCELLED (Restocks Artwork)</option>
                  <option value="RETURN_REQUESTED">RETURN_REQUESTED</option>
                  <option value="RETURNED">RETURNED</option>
                  <option value="REFUNDED">REFUNDED</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[var(--ink-soft)] font-medium">Courier Partner</label>
                <input
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. Blue Dart, Delhivery, DTDC"
                  className="field-input"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[var(--ink-soft)] font-medium">Courier Tracking Waybill # (AWB)</label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. BLUEDART-8921820"
                  className="field-input font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn btn-primary text-xs py-2 flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Save Status Update</span>
              </button>
            </form>
          </div>

          {/* COD Mark as Paid Button */}
          {order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID' && (
            <div className="card p-5 space-y-3 text-xs">
              <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
                Cash on Delivery Action
              </h2>
              <p className="text-[var(--ink-mid)]">
                Customer chose Cash on Delivery. Once cash/UPI is received by the delivery courier, record payment:
              </p>
              <button
                type="button"
                onClick={handleMarkCodPaid}
                disabled={loading}
                className="w-full btn btn-success py-2.5 font-medium transition-colors"
              >
                Mark COD as Paid ({formatPrice(order.total)})
              </button>
            </div>
          )}

          {/* Issue Refund Form */}
          {(order.paymentStatus === 'PAID' || order.paymentStatus === 'PARTIALLY_REFUNDED') && (
            <div className="card p-5 space-y-3 text-xs">
              <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
                Issue Refund
              </h2>
              <form onSubmit={handleIssueRefund} className="space-y-3">
                <div className="space-y-1">
                  <label className="block text-[var(--ink-soft)] font-medium">Refund Amount (paise)</label>
                  <input
                    type="number"
                    max={order.total}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(parseInt(e.target.value || '0', 10))}
                    className="field-input font-mono"
                  />
                  <span className="text-[10px] text-[var(--ink-muted)] block font-mono-data">
                    Equivalent to {formatPrice(refundAmount)}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="block text-[var(--ink-soft)] font-medium">Refund Reason</label>
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    className="field-input"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full btn btn-ghost text-xs py-2 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border-rose-300 dark:border-rose-800 flex items-center justify-center gap-1.5"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Execute Refund</span>
                </button>
              </form>
            </div>
          )}

          {/* Internal Workshop Notes */}
          <div className="card p-5 space-y-3 text-xs">
            <h2 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
              Internal Curator Notes
            </h2>
            <textarea
              rows={3}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="e.g. Teak wood seasoned 3 years, artist signature verified..."
              className="field-input"
            />
            <button
              type="button"
              onClick={handleSaveNotes}
              disabled={loading}
              className="btn btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Internal Notes</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

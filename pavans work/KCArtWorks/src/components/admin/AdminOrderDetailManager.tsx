'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { ArrowLeft, Printer, Truck, CheckCircle2, AlertCircle } from 'lucide-react';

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

interface RefundRecord {
  id: string;
  amount: number;
  status: string;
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
  refunds?: RefundRecord[];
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

  const alreadyRefunded = (order.refunds ?? [])
    .filter((r) => r.status === 'SUCCESS' || r.status === 'PENDING')
    .reduce((sum, r) => sum + r.amount, 0);
  const maxRefundable = Math.max(0, order.total - alreadyRefunded);

  const [status, setStatus] = useState(order.status);
  const [courierName, setCourierName] = useState(order.courierName || '');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [internalNotes, setInternalNotes] = useState(order.internalNotes || '');
  const [refundAmount, setRefundAmount] = useState(maxRefundable);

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

      setMessage('Fulfillment status updated.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error updating status');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkCodPaid = async () => {
    if (!confirm('Confirm marking this Cash on Delivery order as PAID?')) return;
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
      if (!res.ok) throw new Error(data.error);

      setMessage('Order marked as paid on delivery.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update payment status.');
    } finally {
      setLoading(false);
    }
  };

  const handleRefund = async () => {
    if (!confirm(`Confirm issuing refund of ${formatPrice(refundAmount)}?`)) return;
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
          reason: 'Customer request',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setMessage('Refund issued successfully.');
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to issue refund.');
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
      if (res.ok) {
        setMessage('Internal notes saved.');
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to save notes.');
      }
    } catch {
      setError('Failed to save notes.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#DEC99C] dark:border-neutral-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href={PATHS.admin.orders}
            aria-label="Back to orders"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[#4A3E2D] dark:text-neutral-300 hover:text-[#231C10] dark:hover:text-white bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-700 hover:border-[#9E7205] dark:hover:border-[#B8860B] rounded-md transition-colors focus-ring print:hidden"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100 tracking-tight">
                {order.orderNumber}
              </h1>
              <span className="text-[11px] px-2.5 py-0.5 rounded-full font-mono font-semibold bg-[#F8EED3] dark:bg-[#C59B27]/15 text-[#8C6205] dark:text-[#F0D57A] border border-[#DEC99C] dark:border-[#C59B27]/30">
                {order.status}
              </span>
            </div>
            <p className="text-xs text-[#7A694F] dark:text-neutral-400 mt-0.5">
              Placed on {new Date(order.createdAt).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Packing Slip</span>
          </button>
        </div>
      </div>

      {message && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/60 rounded-md text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 print:grid-cols-1 gap-6">
        {/* Left (2 Cols): Items, Customer Address, Timeline */}
        <div className="lg:col-span-2 space-y-6">
          {/* Ordered Artworks */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Ordered Paintings ({order.items.length})
            </h2>

            <div className="divide-y divide-[#DEC99C] dark:divide-neutral-800">
              {order.items.map((i: OrderItemRecord) => (
                <div key={i.id} className="py-3 flex justify-between items-start text-xs text-[#4A3E2D] dark:text-neutral-300">
                  <div>
                    <p className="font-semibold text-sm text-[#231C10] dark:text-neutral-100">{i.titleSnapshot}</p>
                    <p className="mt-0.5">
                      Size: {i.sizeSnapshot} | Framing: {i.frameSnapshot}
                    </p>
                    <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">Unit price: {formatPrice(i.priceSnapshot)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-sm text-[#231C10] dark:text-neutral-100">
                      {formatPrice(i.subtotal)}
                    </p>
                    <p className="text-[11px] text-[#7A694F] dark:text-neutral-400">Qty: {i.quantity}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-[#DEC99C] dark:border-neutral-800 pt-3 space-y-1.5 text-xs">
              <div className="flex justify-between text-[#4A3E2D] dark:text-neutral-300">
                <span>Artwork Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Discount</span>
                  <span>- {formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#4A3E2D] dark:text-neutral-300">
                <span>Insured Wooden Crate Shipping</span>
                <span>{order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</span>
              </div>
              <div className="border-t border-[#DEC99C] dark:border-neutral-800 pt-2 flex justify-between font-bold text-sm text-[#231C10] dark:text-neutral-100">
                <span>Total Amount</span>
                <span>{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Delivery & Customer Info */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs text-[#4A3E2D] dark:text-neutral-300">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Customer & Delivery Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <p className="font-semibold text-[#231C10] dark:text-neutral-100">Customer Contact</p>
                <p className="mt-1">{order.customerName}</p>
                <p>Phone: {order.customerPhone}</p>
                <p>Email: {order.customerEmail}</p>
              </div>
              <div>
                <p className="font-semibold text-[#231C10] dark:text-neutral-100">Shipment Destination</p>
                <p className="mt-1">{addressData.addressLine1}</p>
                {addressData.addressLine2 && <p>{addressData.addressLine2}</p>}
                {addressData.landmark && <p>Landmark: {addressData.landmark}</p>}
                <p>
                  {addressData.city}, {addressData.state} - {addressData.postalCode}
                </p>
              </div>
            </div>
            {order.orderNotes && (
              <div className="pt-2 border-t border-[#DEC99C] dark:border-neutral-800">
                <p className="font-semibold text-[#231C10] dark:text-neutral-100">Collector Delivery Notes:</p>
                <p className="mt-0.5">{order.orderNotes}</p>
              </div>
            )}
          </div>

          {/* Status Timeline History */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Status History
            </h2>
            <div className="space-y-2 text-xs">
              {order.statusHistory.map((h: StatusHistoryRecord) => (
                <div
                  key={h.id}
                  className="p-3 bg-[#F5EFE0] dark:bg-neutral-800/60 border border-[#DEC99C] dark:border-neutral-800 rounded-md flex items-start justify-between gap-3"
                >
                  <div>
                    <span className="font-semibold text-[#231C10] dark:text-neutral-100">{h.status}: </span>
                    <span className="text-[#4A3E2D] dark:text-neutral-300">{h.note}</span>
                    <span className="text-[10px] text-[#7A694F] dark:text-neutral-400 block mt-0.5">By: {h.changedBy}</span>
                  </div>
                  <span className="text-[10px] text-[#7A694F] dark:text-neutral-400 shrink-0">
                    {new Date(h.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sidebar: Status Actions, Refund, Notes */}
        <div className="space-y-6 print:hidden">
          {/* Update Status & Courier Form */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-4">
            <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Update Status & Courier
            </h2>

            <form onSubmit={handleUpdateStatus} className="space-y-3.5 text-xs">
              <div className="space-y-1">
                <label htmlFor="order-status" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                  Order Status
                </label>
                <select
                  id="order-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full min-h-[40px] px-2.5 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
                >
                  <option value="PLACED">Placed</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="PACKED">Packed</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="CANCELLED">Cancelled</option>
                  <option value="RETURNED">Returned</option>
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="courier-name" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                  Courier Partner
                </label>
                <input
                  id="courier-name"
                  type="text"
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  placeholder="e.g. Blue Dart, Delhivery, DTDC"
                  className="w-full min-h-[40px] px-2.5 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 focus-ring"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="tracking-number" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                  Tracking / Waybill #
                </label>
                <input
                  id="tracking-number"
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. BLUEDART-8921820"
                  className="w-full min-h-[40px] px-2.5 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 font-mono focus-ring"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary text-xs py-2.5 flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>Save Status Update</span>
              </button>
            </form>
          </div>

          {/* COD Mark as Paid Button */}
          {order.paymentMethod === 'COD' &&
            order.paymentStatus !== 'PAID' &&
            order.status !== 'CANCELLED' && (
            <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs">
              <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
                Cash on Delivery
              </h2>
              <button
                type="button"
                onClick={handleMarkCodPaid}
                disabled={loading}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-md text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 border border-emerald-600 transition-colors focus-ring disabled:opacity-60 cursor-pointer"
              >
                Mark COD as Paid ({formatPrice(order.total)})
              </button>
            </div>
          )}

          {/* Refund Control */}
          {(order.paymentStatus === 'PAID' || order.paymentStatus === 'PARTIALLY_REFUNDED') &&
            maxRefundable > 0 && (
            <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs">
              <h2 className="text-base font-semibold text-[#231C10] dark:text-neutral-100">
                Issue Refund
              </h2>
              <p className="text-[#4A3E2D] dark:text-neutral-300">
                Remaining refundable: {formatPrice(maxRefundable)}
              </p>
              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label htmlFor="refund-amount" className="block font-medium text-[#4A3E2D] dark:text-neutral-300">
                    Refund Amount (INR)
                  </label>
                  <input
                    id="refund-amount"
                    type="number"
                    value={Math.round(refundAmount / 100)}
                    onChange={(e) => setRefundAmount(parseInt(e.target.value || '0', 10) * 100)}
                    className="w-full min-h-[40px] px-2.5 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 focus-ring"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleRefund}
                  disabled={loading}
                  className="w-full btn-secondary text-xs py-2 !text-red-700 dark:!text-red-400 !border-red-200 dark:!border-red-900/60 hover:!bg-red-50 dark:hover:!bg-red-950/50"
                >
                  Process Refund
                </button>
              </div>
            </div>
          )}

          {/* Internal Notes */}
          <div className="p-6 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-3 text-xs">
            <label htmlFor="internal-notes" className="block text-base font-semibold text-[#231C10] dark:text-neutral-100">
              Workshop Notes (Private)
            </label>
            <textarea
              id="internal-notes"
              rows={3}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Internal notes regarding framing finish or dispatch..."
              className="w-full px-2.5 py-2 bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500 focus-ring"
            />
            <button
              type="button"
              onClick={handleSaveNotes}
              className="btn-secondary text-xs py-2 px-3.5"
            >
              Save Notes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


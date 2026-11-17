'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { PrintChallanModal } from '@/components/admin/PrintChallanModal';
import {
  ArrowLeft,
  Printer,
  Truck,
  DollarSign,
  Ban,
  Save,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  Clock,
  User,
  ShieldCheck,
  Package,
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
  userId?: string | null;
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

const POPULAR_COURIERS = [
  'Blue Dart Express',
  'Delhivery Express',
  'DTDC Courier',
  'India Post Speed Post',
  'Trackon Courier',
  'FedEx India',
  'Xpressbees',
  'Self Pickup / Local Handover',
];

export function AdminOrderDetailManager({ order }: { order: OrderDetail }) {
  const router = useRouter();

  const [status, setStatus] = useState(order.status);
  const [courierName, setCourierName] = useState(order.courierName || 'Blue Dart Express');
  const [trackingNumber, setTrackingNumber] = useState(order.trackingNumber || '');
  const [statusNote, setStatusNote] = useState('');
  const [internalNotes, setInternalNotes] = useState(order.internalNotes || '');
  const [refundAmount, setRefundAmount] = useState(order.total);
  const [refundReason, setRefundReason] = useState('Customer cancellation request');

  const [printOpen, setPrintOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  let addressData: AddressData = {};
  try {
    addressData = JSON.parse(order.shippingAddress);
  } catch {
    addressData = { addressLine1: order.shippingAddress };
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
          courierName: courierName.trim(),
          trackingNumber: trackingNumber.trim(),
          note: statusNote.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update order status');

      setMessage('Fulfillment & courier status successfully updated.');
      setStatusNote('');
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
          reason: refundReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      setMessage('Refund record created successfully.');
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
        setMessage('Internal curator notes saved.');
      } else {
        const data = await res.json();
        setError(data.error || 'Failed to save notes.');
      }
    } catch {
      setError('Technical error saving internal notes.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Bar (FundsRoom style) */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href={PATHS.admin.orders}
            className="p-2 text-slate-500 hover:text-slate-800 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-semibold text-xl text-slate-900 tracking-tight font-mono">
                {order.orderNumber}
              </h1>
              <StatusBadge status={order.status} />
              <StatusBadge status={order.paymentStatus} />
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              Order Date: {new Date(order.createdAt).toLocaleString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
          >
            <Printer className="w-4 h-4 text-slate-500" />
            <span>Print Delivery Challan</span>
          </button>

          <Link
            href="/admin/delivery"
            className="px-3.5 py-2 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors flex items-center gap-1.5"
          >
            <Truck className="w-4 h-4" />
            <span>Dispatch Center</span>
          </Link>
        </div>
      </div>

      {message && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column (2 Cols): Items, Financials, Logistics form */}
        <div className="lg:col-span-2 space-y-6">
          {/* Items Table Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl shadow-xs overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h2 className="font-semibold text-sm text-slate-900">
                Purchased Artworks ({order.items.length})
              </h2>
              <span className="text-xs text-slate-500 font-mono">
                Total: {formatPrice(order.total)}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[10px] font-mono uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Artwork Description</th>
                    <th className="py-2.5 px-4 font-semibold">Variant & Framing</th>
                    <th className="py-2.5 px-4 font-semibold text-center">Qty</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Unit Price</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800">
                  {order.items.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {item.titleSnapshot}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {item.sizeSnapshot} • {item.frameSnapshot}
                      </td>
                      <td className="py-3 px-4 text-center font-mono font-bold">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-600">
                        {formatPrice(item.priceSnapshot)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">
                        {formatPrice(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Financial Summary Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal:</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {order.discount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Discount Applied:</span>
                  <span>-{formatPrice(order.discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Courier Shipping Fee:</span>
                <span>{order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-slate-900 pt-2 border-t border-slate-200">
                <span>Final Billed Amount:</span>
                <span className="text-blue-600">{formatPrice(order.total)}</span>
              </div>
            </div>
          </div>

          {/* Fulfillment & Courier Dispatch Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
            <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-600" />
              <span>Update Fulfillment & Courier Logistics</span>
            </h2>

            <form onSubmit={handleUpdateStatus} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block font-medium text-slate-700">Fulfillment Status *</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-900 font-medium outline-none focus:bg-white"
                  >
                    <option value="PLACED">PLACED (Order Placed)</option>
                    <option value="CONFIRMED">CONFIRMED (Payment Verified)</option>
                    <option value="PACKED">PACKED (Ready for Courier Pickup)</option>
                    <option value="SHIPPED">SHIPPED (In Transit with Courier)</option>
                    <option value="DELIVERED">DELIVERED (Customer Handover Complete)</option>
                    <option value="CANCELLED">CANCELLED</option>
                    <option value="RETURNED">RETURNED</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block font-medium text-slate-700">Courier Partner</label>
                  <select
                    value={courierName}
                    onChange={(e) => setCourierName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-900 outline-none focus:bg-white"
                  >
                    {POPULAR_COURIERS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block font-medium text-slate-700">Tracking / Waybill AWB Number</label>
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. BD-89218932 or DEL-902189"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-900 font-mono outline-none focus:bg-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block font-medium text-slate-700">Status Change Note (Optional)</label>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="e.g. Handed over to Blue Dart Nathdwara hub"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-900 outline-none focus:bg-white"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-xs disabled:opacity-60 transition-colors"
                >
                  {loading ? 'Saving...' : 'Update Fulfillment Status'}
                </button>
              </div>
            </form>
          </div>

          {/* Payment Gateway & Settlement Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-4">
            <h2 className="font-semibold text-sm text-slate-900 border-b border-slate-100 pb-2 flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-600" />
              <span>Payment Details & Settlement</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase">Payment Method</span>
                <p className="font-bold text-slate-900 mt-0.5">{order.paymentMethod}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase">Status</span>
                <div className="mt-0.5"><StatusBadge status={order.paymentStatus} /></div>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase">Settled Amount</span>
                <p className="font-bold text-slate-900 mt-0.5">{formatPrice(order.total)}</p>
              </div>
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <span className="text-[10px] text-slate-400 uppercase">Gateway Provider</span>
                <p className="font-bold text-slate-900 mt-0.5">Razorpay Secure</p>
              </div>
            </div>

            {order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID' && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between">
                <div>
                  <span className="font-bold text-amber-900">Cash On Delivery Pending</span>
                  <p className="text-[11px] text-amber-700">Collect {formatPrice(order.total)} at the time of delivery.</p>
                </div>
                <button
                  type="button"
                  onClick={handleMarkCodPaid}
                  disabled={loading}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg text-xs"
                >
                  Mark COD as Paid
                </button>
              </div>
            )}

            {/* Refunds Section */}
            {order.paymentStatus === 'PAID' && (
              <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
                <span className="font-semibold text-slate-700">Issue Order Refund (Gateway / Store Credit)</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={refundAmount / 100}
                    onChange={(e) => setRefundAmount(Math.round(parseFloat(e.target.value || '0') * 100))}
                    className="w-32 px-3 py-1.5 border border-slate-200 rounded-lg font-mono bg-slate-50"
                  />
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Reason for refund..."
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={handleRefund}
                    disabled={loading}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 rounded-lg"
                  >
                    Issue Refund
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1 Col): Collector, Address, Timeline, Notes */}
        <div className="space-y-6">
          {/* Collector Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-semibold text-xs text-slate-900 uppercase font-mono tracking-wider flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-blue-600" />
                <span>Collector Information</span>
              </h3>
              {order.userId && (
                <Link
                  href={`/admin/customers/${order.userId}`}
                  className="text-xs text-blue-600 font-semibold hover:underline"
                >
                  View CRM
                </Link>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <p className="font-bold text-slate-900 text-sm">{order.customerName}</p>
              <div className="flex items-center gap-2 text-slate-600">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <a href={`mailto:${order.customerEmail}`} className="text-blue-600 hover:underline">
                  {order.customerEmail}
                </a>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="w-3.5 h-3.5 text-slate-400" />
                <a href={`tel:${order.customerPhone}`} className="font-mono hover:underline">
                  {order.customerPhone}
                </a>
              </div>
            </div>
          </div>

          {/* Shipping Address Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3">
            <h3 className="font-semibold text-xs text-slate-900 uppercase font-mono tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>Destination Address</span>
            </h3>

            <div className="text-xs text-slate-700 space-y-1">
              <p className="font-semibold text-slate-900">{addressData.customerName || order.customerName}</p>
              <p>{addressData.addressLine1}</p>
              {addressData.addressLine2 && <p>{addressData.addressLine2}</p>}
              {addressData.landmark && <p className="text-slate-400 italic">Landmark: {addressData.landmark}</p>}
              <p className="font-semibold font-mono text-slate-900 pt-1">
                {addressData.city}, {addressData.state} - {addressData.postalCode}
              </p>
            </div>
          </div>

          {/* Private Curator Notes Card */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-semibold text-xs text-slate-900 uppercase font-mono tracking-wider">
                Internal Private Notes
              </h3>
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={loading}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <Save className="w-3 h-3" /> Save
              </button>
            </div>

            <textarea
              rows={3}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              placeholder="Private workshop notes (not visible to customer)..."
              className="w-full p-2.5 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-800 outline-none focus:bg-white"
            />
          </div>

          {/* Status Timeline / Audit History */}
          <div className="bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3">
            <h3 className="font-semibold text-xs text-slate-900 uppercase font-mono tracking-wider border-b border-slate-100 pb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>Fulfillment History</span>
            </h3>

            <div className="space-y-3 text-xs">
              {order.statusHistory.map((h, i) => (
                <div key={h.id || i} className="flex items-start gap-2.5">
                  <div className="w-2 h-2 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">{h.status}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {new Date(h.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                        })}
                      </span>
                    </div>
                    {h.note && <p className="text-[11px] text-slate-500 mt-0.5">{h.note}</p>}
                    <p className="text-[10px] text-slate-400 font-mono">By: {h.changedBy}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Printable Challan Modal */}
      {printOpen && (
        <PrintChallanModal
          order={order}
          onClose={() => setPrintOpen(false)}
        />
      )}
    </div>
  );
}

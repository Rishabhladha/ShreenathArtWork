'use client';

import React from 'react';
import { X, Printer } from 'lucide-react';
import { formatPrice } from '@/lib/money';

export interface ChallanOrderData {
  orderNumber: string;
  createdAt: string | Date;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  items: Array<{
    id: string;
    titleSnapshot: string;
    sizeSnapshot: string;
    frameSnapshot: string;
    priceSnapshot: number;
    quantity: number;
    subtotal: number;
  }>;
}

interface PrintChallanModalProps {
  order: ChallanOrderData | null;
  onClose: () => void;
}

export function PrintChallanModal({ order, onClose }: PrintChallanModalProps) {
  if (!order) return null;

  let parsedAddress: any = {};
  try {
    parsedAddress = JSON.parse(order.shippingAddress);
  } catch {
    parsedAddress = { addressLine1: order.shippingAddress };
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      {/* Container */}
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        {/* Header Controls (Hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-slate-800">
              Delivery Challan & Dispatch Slip — #{order.orderNumber}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print Slip</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Delivery Challan Body */}
        <div className="flex-1 overflow-y-auto p-8 text-slate-800 font-sans space-y-6 print:p-0 print:overflow-visible">
          {/* Header */}
          <div className="flex justify-between items-start border-b border-slate-300 pb-5">
            <div>
              <h1 className="text-xl font-bold font-serif tracking-wide text-slate-900">
                SHREENATH ART WORK
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Authentic Nathdwara Pichwai & Traditional Devotional Fine Art
              </p>
              <p className="text-[11px] text-slate-600 mt-1">
                Opposite Temple Gate, Nathdwara, Rajasthan 313301
              </p>
              <p className="text-[11px] text-slate-600">
                Phone: +91 9079901405 • shreenathartwork@gmail.com
              </p>
            </div>

            <div className="text-right">
              <span className="inline-block px-3 py-1 bg-slate-900 text-white text-xs font-bold font-mono rounded uppercase tracking-wider mb-2">
                DISPATCH CHALLAN
              </span>
              <p className="font-mono text-sm font-bold text-slate-900">
                {order.orderNumber}
              </p>
              <p className="text-xs text-slate-500 font-mono">
                Date: {new Date(order.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>

          {/* Logistics & Recipient Grid */}
          <div className="grid grid-cols-2 gap-6 text-xs bg-slate-50/70 p-4 rounded-xl border border-slate-200">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block mb-1">
                DELIVER TO (RECIPIENT):
              </span>
              <p className="font-bold text-sm text-slate-900">{order.customerName}</p>
              <p className="text-slate-700 mt-0.5">{parsedAddress.addressLine1}</p>
              {parsedAddress.addressLine2 && <p className="text-slate-700">{parsedAddress.addressLine2}</p>}
              {parsedAddress.landmark && <p className="text-slate-500 italic">Landmark: {parsedAddress.landmark}</p>}
              <p className="text-slate-800 font-semibold mt-1">
                {parsedAddress.city}, {parsedAddress.state} - {parsedAddress.postalCode}
              </p>
              <p className="text-slate-700 mt-1 font-mono font-medium">
                Phone: {order.customerPhone || parsedAddress.phone}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 font-mono block mb-1">
                COURIER & DISPATCH DETAILS:
              </span>
              <div className="space-y-1 font-mono">
                <p>
                  <span className="text-slate-500">Carrier:</span>{' '}
                  <span className="font-bold text-slate-800">{order.courierName || 'Standard Express'}</span>
                </p>
                <p>
                  <span className="text-slate-500">Tracking AWB:</span>{' '}
                  <span className="font-bold text-slate-900">{order.trackingNumber || 'Pending Waybill'}</span>
                </p>
                <p>
                  <span className="text-slate-500">Payment:</span>{' '}
                  <span className="font-semibold">{order.paymentMethod} ({order.paymentStatus})</span>
                </p>
                <p>
                  <span className="text-slate-500">Declared Value:</span>{' '}
                  <span className="font-bold text-slate-900">{formatPrice(order.total)}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Items Manifest Table */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-700 font-mono text-[10px] uppercase border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Artwork Description</th>
                  <th className="py-2.5 px-3">Size & Framing</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {order.items.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {item.titleSnapshot}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {item.sizeSnapshot} • {item.frameSnapshot}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-bold">
                      {item.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {formatPrice(item.priceSnapshot)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold">
                      {formatPrice(item.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 font-mono text-xs">
                <tr>
                  <td colSpan={4} className="py-2 px-3 text-right text-slate-500">Subtotal:</td>
                  <td colSpan={2} className="py-2 px-3 text-right font-semibold">{formatPrice(order.subtotal)}</td>
                </tr>
                {order.discount > 0 && (
                  <tr>
                    <td colSpan={4} className="py-1 px-3 text-right text-slate-500">Discount:</td>
                    <td colSpan={2} className="py-1 px-3 text-right text-emerald-600 font-semibold">-{formatPrice(order.discount)}</td>
                  </tr>
                )}
                <tr>
                  <td colSpan={4} className="py-1 px-3 text-right text-slate-500">Shipping Charge:</td>
                  <td colSpan={2} className="py-1 px-3 text-right font-semibold">{order.shippingFee === 0 ? 'FREE' : formatPrice(order.shippingFee)}</td>
                </tr>
                <tr className="border-t border-slate-300 font-bold text-sm">
                  <td colSpan={4} className="py-2.5 px-3 text-right text-slate-900">Total Invoice Amount:</td>
                  <td colSpan={2} className="py-2.5 px-3 text-right text-blue-600 font-mono">{formatPrice(order.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Packing & Handling Instructions */}
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-[11px] text-amber-900 flex items-center justify-between">
            <div>
              <span className="font-bold">Fragile Artwork Handling:</span> Handle with care. Keep in climate-controlled conditions away from moisture.
            </div>
            <div className="font-mono font-bold text-xs uppercase text-amber-800">
              Verified & Packed
            </div>
          </div>

          {/* Signatures */}
          <div className="pt-8 grid grid-cols-2 gap-12 text-xs text-slate-500">
            <div className="border-t border-slate-300 pt-2 text-center">
              <p className="font-semibold text-slate-800">Dispatch Curator (Authorized Signature)</p>
              <p className="text-[10px] text-slate-400 mt-0.5">SHREENATH ART WORK Workshop</p>
            </div>
            <div className="border-t border-slate-300 pt-2 text-center">
              <p className="font-semibold text-slate-800">Recipient Signature / Delivery Acknowledgment</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Received in secure and undamaged condition</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

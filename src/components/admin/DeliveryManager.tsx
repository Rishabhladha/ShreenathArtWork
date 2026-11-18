'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { PrintChallanModal, type ChallanOrderData } from '@/components/admin/PrintChallanModal';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import {
  Truck,
  Search,
  Printer,
  ExternalLink,
  Edit2,
  Check,
  X,
  Package,
  AlertCircle,
  FileText,
} from 'lucide-react';

interface ShipmentRecord {
  id: string;
  orderNumber: string;
  createdAt: string | Date;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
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

interface DeliveryManagerProps {
  initialOrders: ShipmentRecord[];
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

function formatDisplayAddress(raw?: string | null): string {
  if (!raw) return '—';
  try {
    const parsed = JSON.parse(raw);
    const parts = [parsed.addressLine1, parsed.city, parsed.state, parsed.postalCode || parsed.pincode].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
  } catch {
    // plain string
  }
  return raw;
}

export function DeliveryManager({ initialOrders }: DeliveryManagerProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<ShipmentRecord[]>(initialOrders);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Print Modal
  const [printOrder, setPrintOrder] = useState<ChallanOrderData | null>(null);

  // Edit Courier modal / state
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editCourier, setEditCourier] = useState('');
  const [editTracking, setEditTracking] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const startEdit = (ord: ShipmentRecord) => {
    setEditingOrderId(ord.id);
    setEditCourier(ord.courierName || 'Blue Dart Express');
    setEditTracking(ord.trackingNumber || '');
    setErrorMsg(null);
  };

  const handleSaveCourier = async (orderId: string) => {
    setSaving(true);
    setErrorMsg(null);

    try {
      const res = await fetch(PATHS.api.admin.order(orderId), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          courierName: editCourier.trim(),
          trackingNumber: editTracking.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update courier');

      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? { ...o, courierName: editCourier.trim(), trackingNumber: editTracking.trim() }
            : o
        )
      );
      setEditingOrderId(null);
      router.refresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error updating courier');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatusChange = async (orderId: string, nextStatus: string) => {
    try {
      const res = await fetch(PATHS.api.admin.order(orderId), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_status',
          status: nextStatus,
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || 'Failed to update status');
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
      );
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error updating status');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (statusFilter !== 'ALL' && o.status !== statusFilter) {
      return false;
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchNum = o.orderNumber.toLowerCase().includes(q);
      const matchCust = o.customerName.toLowerCase().includes(q);
      const matchPhone = o.customerPhone.toLowerCase().includes(q);
      const matchCourier = (o.courierName || '').toLowerCase().includes(q);
      const matchAwb = (o.trackingNumber || '').toLowerCase().includes(q);
      if (!matchNum && !matchCust && !matchPhone && !matchCourier && !matchAwb) {
        return false;
      }
    }
    return true;
  });

  const getTrackingUrl = (courier?: string | null, awb?: string | null) => {
    if (!awb) return null;
    const c = (courier || '').toLowerCase();
    if (c.includes('blue dart') || c.includes('bluedart')) {
      return `https://www.bluedart.com/tracking?trackNumber=${encodeURIComponent(awb)}`;
    }
    if (c.includes('delhivery')) {
      return `https://www.delhivery.com/track/package/${encodeURIComponent(awb)}`;
    }
    if (c.includes('dtdc')) {
      return `https://www.dtdc.in/tracking/shipment-tracking.asp?strCnno=${encodeURIComponent(awb)}`;
    }
    if (c.includes('india post') || c.includes('speed post')) {
      return `https://www.indiapost.gov.in/_layouts/15/dpt.cptc.etracking/tracking.aspx`;
    }
    return null;
  };

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-xl text-xs flex items-center gap-2" style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626' }}>
          <AlertCircle size={15} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Search & Filter Header (FundsRoom style) */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-3">
        {/* Search Input */}
        <div className="relative" style={{ minWidth: '280px', flex: '1 1 280px' }}>
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--ink-muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Challan #, Customer, Courier, AWB..."
            className="field-input"
            style={{ paddingLeft: '34px', paddingRight: '34px' }}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded transition-colors"
              style={{ color: 'var(--ink-muted)' }}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {['ALL', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'RETURNED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className="stamp-badge cursor-pointer transition-all"
              style={{
                background: statusFilter === st ? 'var(--violet)' : 'var(--navy-light)',
                color: statusFilter === st ? '#FFFFFF' : 'var(--ink-mid)',
                borderColor: statusFilter === st ? 'var(--violet)' : 'var(--edge)',
                padding: '4px 12px',
                fontSize: '11px',
              }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Shipments Table matching FundsRoom .ledger-table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Challan / Order</th>
                <th>Recipient & Destination</th>
                <th>Artworks Manifest</th>
                <th>Courier Logistics</th>
                <th>Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-sm italic" style={{ color: 'var(--ink-muted)' }}>
                    No shipments found matching criteria.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const trackingUrl = getTrackingUrl(ord.courierName, ord.trackingNumber);
                  const isEditing = editingOrderId === ord.id;
                  const totalUnits = ord.items.reduce((s, it) => s + it.quantity, 0);

                  return (
                    <tr key={ord.id}>
                      {/* Order info */}
                      <td>
                        <Link
                          href={PATHS.admin.orderDetail(ord.id)}
                          className="font-mono font-bold hover:underline block"
                          style={{ color: 'var(--ink-dark)' }}
                        >
                          {ord.orderNumber}
                        </Link>
                        <span className="font-mono text-[11px] block mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                          {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                        <span className="font-mono text-xs font-semibold block mt-0.5" style={{ color: 'var(--ink-dark)' }}>
                          {formatPrice(ord.total)}
                        </span>
                      </td>

                      {/* Recipient */}
                      <td>
                        <div className="font-medium" style={{ color: 'var(--ink-dark)' }}>{ord.customerName}</div>
                        <div className="font-mono text-[11px]" style={{ color: 'var(--ink-soft)' }}>{ord.customerPhone}</div>
                        <div className="text-[11px] truncate max-w-[180px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {formatDisplayAddress(ord.shippingAddress)}
                        </div>
                      </td>

                      {/* Manifest */}
                      <td>
                        <div className="flex items-center gap-1.5 font-semibold text-xs" style={{ color: 'var(--ink-dark)' }}>
                          <Package size={13} style={{ color: 'var(--violet)' }} />
                          <span>{totalUnits} piece{totalUnits !== 1 ? 's' : ''} ({ord.items.length} titles)</span>
                        </div>
                        <div className="space-y-0.5 mt-1 max-w-[200px]">
                          {ord.items.slice(0, 2).map((item) => (
                            <div key={item.id} className="text-[11px] truncate" style={{ color: 'var(--ink-soft)' }}>
                              • {item.titleSnapshot} ({item.sizeSnapshot}) x{item.quantity}
                            </div>
                          ))}
                          {ord.items.length > 2 && (
                            <span className="text-[10px] font-mono" style={{ color: 'var(--ink-muted)' }}>
                              +{ord.items.length - 2} more artwork(s)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Courier & AWB */}
                      <td>
                        {isEditing ? (
                          <div className="space-y-1.5 p-2 rounded-lg" style={{ background: 'var(--surface-2)' }}>
                            <select
                              value={editCourier}
                              onChange={(e) => setEditCourier(e.target.value)}
                              className="field-input text-xs py-1"
                            >
                              {POPULAR_COURIERS.map((c) => (
                                <option key={c} value={c}>{c}</option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={editTracking}
                              onChange={(e) => setEditTracking(e.target.value)}
                              placeholder="Waybill / Tracking #"
                              className="field-input text-xs font-mono py-1"
                            />
                            <div className="flex items-center gap-1.5 pt-1">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleSaveCourier(ord.id)}
                                className="btn btn-primary text-xs py-1 px-2 gap-1"
                              >
                                <Check size={12} />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingOrderId(null)}
                                className="btn btn-ghost text-xs py-1 px-2"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div>
                            {ord.courierName ? (
                              <div>
                                <span className="font-semibold text-xs block" style={{ color: 'var(--ink-dark)' }}>
                                  {ord.courierName}
                                </span>
                                {ord.trackingNumber ? (
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    <span className="font-mono text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                                      AWB: {ord.trackingNumber}
                                    </span>
                                    {trackingUrl && (
                                      <a
                                        href={trackingUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-0.5 text-[11px] font-medium"
                                        style={{ color: 'var(--violet)' }}
                                      >
                                        <ExternalLink size={10} />
                                      </a>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[10px] italic block" style={{ color: 'var(--ink-muted)' }}>
                                    No AWB assigned
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs italic block" style={{ color: 'var(--ink-muted)' }}>
                                Courier unassigned
                              </span>
                            )}

                            <button
                              type="button"
                              onClick={() => startEdit(ord)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold mt-1 cursor-pointer transition-colors"
                              style={{ color: 'var(--violet)' }}
                            >
                              <Edit2 size={10} />
                              <span>{ord.courierName ? 'Edit Waybill' : 'Assign Courier'}</span>
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td>
                        <div className="space-y-1.5">
                          <StatusBadge status={ord.status} />

                          {/* Quick dispatch buttons */}
                          <div className="flex items-center gap-1 flex-wrap">
                            {ord.status === 'CONFIRMED' && (
                              <button
                                onClick={() => handleQuickStatusChange(ord.id, 'PACKED')}
                                className="stamp-badge cursor-pointer text-[10px] py-0.5 px-2"
                                style={{ background: '#FFFBEB', color: '#D97706', borderColor: '#FDE68A' }}
                              >
                                Mark Packed
                              </button>
                            )}
                            {ord.status === 'PACKED' && (
                              <button
                                onClick={() => handleQuickStatusChange(ord.id, 'SHIPPED')}
                                className="stamp-badge cursor-pointer text-[10px] py-0.5 px-2"
                                style={{ background: '#F0F9FF', color: '#0284C7', borderColor: '#BAE6FD' }}
                              >
                                Dispatch
                              </button>
                            )}
                            {ord.status === 'SHIPPED' && (
                              <button
                                onClick={() => handleQuickStatusChange(ord.id, 'DELIVERED')}
                                className="stamp-badge cursor-pointer text-[10px] py-0.5 px-2"
                                style={{ background: '#ECFDF5', color: '#059669', borderColor: '#A7F3D0' }}
                              >
                                Mark Delivered
                              </button>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setPrintOrder({
                                orderNumber: ord.orderNumber,
                                createdAt: ord.createdAt,
                                customerName: ord.customerName,
                                customerPhone: ord.customerPhone,
                                customerEmail: ord.customerEmail,
                                shippingAddress: ord.shippingAddress,
                                courierName: ord.courierName,
                                trackingNumber: ord.trackingNumber,
                                items: ord.items,
                                subtotal: ord.subtotal,
                                discount: ord.discount,
                                shippingFee: ord.shippingFee,
                                total: ord.total,
                                paymentStatus: ord.paymentStatus,
                                paymentMethod: ord.paymentMethod,
                              })
                            }
                            className="btn btn-primary text-xs py-1.5 px-3 gap-1.5"
                          >
                            <Printer size={13} />
                            <span>Challan</span>
                          </button>

                          <Link
                            href={PATHS.admin.orderDetail(ord.id)}
                            className="btn btn-ghost text-xs py-1.5 px-2.5"
                          >
                            Order
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Challan Modal */}
      {printOrder && (
        <PrintChallanModal
          order={printOrder}
          onClose={() => setPrintOrder(null)}
        />
      )}
    </div>
  );
}

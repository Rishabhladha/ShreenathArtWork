'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatPrice } from '@/lib/money';
import { CreditCard, CheckCircle2, AlertTriangle, RefreshCw, Sparkles, ArrowRight } from 'lucide-react';

interface PaymentItem {
  id: string;
  orderId: string;
  provider: string;
  providerPaymentId?: string | null;
  providerOrderId?: string | null;
  amount: number;
  status: string;
  method?: string | null;
  createdAt: string | Date;
  order: {
    orderNumber: string;
    paymentStatus: string;
  };
}

interface Discrepancy {
  id: string;
  type: string;
  orderId: string;
  orderNumber: string;
  amount: number;
  paymentId: string | null;
  providerPaymentId: string | null;
  description: string;
}

export function AdminPaymentsManager({ initialPayments }: { initialPayments: PaymentItem[] }) {
  const [payments] = useState(initialPayments);
  const [activeTab, setActiveTab] = useState<'LOG' | 'RECONCILE'>('LOG');
  const [discrepancies, setDiscrepancies] = useState<Discrepancy[]>([]);
  const [scanning, setScanning] = useState(false);
  const [fixing, setFixing] = useState(false);

  const scanReconciliation = async () => {
    setScanning(true);
    try {
      const res = await fetch('/api/admin/payments/reconcile');
      const data = await res.json();
      if (res.ok && data.discrepancies) {
        setDiscrepancies(data.discrepancies);
      }
    } catch (err) {
      console.error('Scan error:', err);
    } finally {
      setScanning(false);
    }
  };

  useEffect(() => {
    let ignore = false;
    if (activeTab === 'RECONCILE') {
      queueMicrotask(() => setScanning(true));
      fetch('/api/admin/payments/reconcile')
        .then((res) => res.json())
        .then((data) => {
          if (!ignore && data.discrepancies) {
            setDiscrepancies(data.discrepancies);
          }
        })
        .catch((err) => {
          console.error('Scan error:', err);
        })
        .finally(() => {
          if (!ignore) setScanning(false);
        });
    }
    return () => {
      ignore = true;
    };
  }, [activeTab]);

  const handleAutoFix = async (orderId?: string, paymentId?: string | null) => {
    setFixing(true);
    try {
      const res = await fetch('/api/admin/payments/reconcile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, paymentId }),
      });
      const data = await res.json();
      if (res.ok) {
        alert(`Successfully reconciled ${data.fixedCount} order(s).`);
        scanReconciliation();
      } else {
        alert(data.error || 'Reconciliation failed.');
      }
    } catch {
      alert('Network error.');
    } finally {
      setFixing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#D9CDB8] pb-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('LOG')}
          className={`px-3 py-1.5 rounded-xs font-medium transition-colors ${
            activeTab === 'LOG'
              ? 'bg-[#1A1613] text-white font-semibold'
              : 'text-[#5C554C] hover:text-[#1A1613]'
          }`}
        >
          Payment Ledger ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('RECONCILE')}
          className={`px-3 py-1.5 rounded-xs font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'RECONCILE'
              ? 'bg-[#1A1613] text-white font-semibold'
              : 'text-[#5C554C] hover:text-[#1A1613]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#B58A3C]" />
          <span>Gateway Reconciliation</span>
        </button>
      </div>

      {/* Tab 1: Ledger Table */}
      {activeTab === 'LOG' && (
        <div className="bg-white border border-[#D9CDB8] rounded-md overflow-hidden shadow-2xs">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#FBF8F3] text-[#1A1613] border-b border-[#D9CDB8] font-mono">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Payment ID</th>
                <th className="py-2.5 px-3 font-semibold">Order #</th>
                <th className="py-2.5 px-3 font-semibold">Date</th>
                <th className="py-2.5 px-3 font-semibold">Gateway Order ID</th>
                <th className="py-2.5 px-3 font-semibold">Method</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDE6DA]">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#8A8175]">
                    No payment attempts logged yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FBF8F3]/60 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-[#1A1613]">
                      {p.providerPaymentId || p.id.slice(0, 14)}
                    </td>
                    <td className="py-2.5 px-3">
                      <Link
                        href={`/admin/orders/${p.orderId}`}
                        className="text-[#B58A3C] hover:underline font-mono"
                      >
                        {p.order?.orderNumber}
                      </Link>
                    </td>
                    <td className="py-2.5 px-3 text-[#8A8175]">
                      {new Date(p.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#5C554C]">
                      {p.providerOrderId || 'N/A'}
                    </td>
                    <td className="py-2.5 px-3 text-[#5C554C]">{p.method || p.provider}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 text-[10px] rounded-xs font-semibold border font-mono ${
                          p.status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : p.status === 'FAILED'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-stone-50 text-stone-700 border-stone-200'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[#1A1613] font-mono">
                      {formatPrice(p.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 2: Gateway Reconciliation Scanner */}
      {activeTab === 'RECONCILE' && (
        <div className="space-y-4">
          <div className="p-4 bg-white border border-[#D9CDB8] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[#1A1613]">
                Order & Payment Integrity Scanner
              </h3>
              <p className="text-xs text-[#5C554C] mt-0.5">
                Detects orphaned captured payments, missed webhooks, or unconfirmed orders.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={scanReconciliation}
                disabled={scanning}
                className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                <span>Rescan</span>
              </button>

              {discrepancies.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleAutoFix()}
                  disabled={fixing}
                  className="btn-primary text-xs py-1.5 px-4"
                >
                  {fixing ? 'Fixing...' : 'Auto-Fix All Discrepancies'}
                </button>
              )}
            </div>
          </div>

          {scanning ? (
            <div className="py-12 text-center text-xs text-[#8A8175]">
              Auditing orders against payment records...
            </div>
          ) : discrepancies.length === 0 ? (
            <div className="p-8 bg-white border border-[#D9CDB8] rounded-md text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#4F6B57] mx-auto" />
              <h4 className="font-serif text-base font-semibold text-[#1A1613]">
                All Payments Fully Reconciled
              </h4>
              <p className="text-xs text-[#5C554C] max-w-sm mx-auto">
                No ledger discrepancies found. Every paid order has a verified payment transaction, and no captured funds remain unclaimed.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {discrepancies.map((d) => (
                <div
                  key={d.id}
                  className="p-4 bg-white border border-[#B7791F] rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-semibold text-[#1A1613]">
                      <AlertTriangle className="w-4 h-4 text-[#B7791F]" />
                      <span>Order #{d.orderNumber}</span>
                      <span className="font-mono text-[#8A8175]">({formatPrice(d.amount)})</span>
                    </div>
                    <p className="text-[#5C554C] pl-6">{d.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAutoFix(d.orderId, d.paymentId)}
                    disabled={fixing}
                    className="btn-primary text-xs py-1.5 px-4 self-start sm:self-center shrink-0"
                  >
                    Auto-Fix & Mark Paid
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

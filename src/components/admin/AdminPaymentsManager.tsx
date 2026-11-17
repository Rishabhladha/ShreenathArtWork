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
      <div className="flex items-center gap-2 border-b border-[var(--edge)] pb-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('LOG')}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
            activeTab === 'LOG'
              ? 'bg-[#0B132B] dark:bg-[#E5C158] text-white dark:text-[#0B132B] font-semibold shadow-xs'
              : 'text-[var(--ink-soft)] hover:text-[var(--ink-dark)] hover:bg-[var(--surface-2)]'
          }`}
        >
          Payment Ledger ({payments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('RECONCILE')}
          className={`px-3 py-1.5 rounded-md font-medium transition-colors flex items-center gap-1.5 ${
            activeTab === 'RECONCILE'
              ? 'bg-[#0B132B] dark:bg-[#E5C158] text-white dark:text-[#0B132B] font-semibold shadow-xs'
              : 'text-[var(--ink-soft)] hover:text-[var(--ink-dark)] hover:bg-[var(--surface-2)]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[var(--gold)]" />
          <span>Gateway Reconciliation</span>
        </button>
      </div>

      {/* Tab 1: Ledger Table with Visible Row & Column Gridlines */}
      {activeTab === 'LOG' && (
        <div className="ledger-table-container">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Payment ID</th>
                <th>Order #</th>
                <th>Date</th>
                <th>Gateway Order ID</th>
                <th>Method</th>
                <th>Status</th>
                <th className="text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[var(--ink-muted)]">
                    No payment attempts logged yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-[var(--ink-dark)] font-mono-data">
                      {p.providerPaymentId || p.id.slice(0, 14)}
                    </td>
                    <td>
                      <Link
                        href={`/admin/orders/${p.orderId}`}
                        className="text-[var(--ink-dark)] hover:text-[var(--gold)] hover:underline font-mono font-semibold transition-colors font-mono-data"
                      >
                        {p.order?.orderNumber}
                      </Link>
                    </td>
                    <td className="text-[var(--ink-soft)]">
                      {new Date(p.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="font-mono text-[var(--ink-soft)] font-mono-data">
                      {p.providerOrderId || 'N/A'}
                    </td>
                    <td className="text-[var(--ink-mid)]">{p.method || p.provider}</td>
                    <td>
                      <span
                        className={`stamp-badge ${
                          p.status === 'PAID'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800'
                            : p.status === 'FAILED'
                            ? 'bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800'
                            : 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="text-right font-medium text-[var(--ink-dark)] font-mono-data">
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
          <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-sm font-semibold text-[var(--ink-dark)]">
                Order & Payment Integrity Scanner
              </h3>
              <p className="text-xs text-[var(--ink-soft)] mt-0.5">
                Detects orphaned captured payments, missed webhooks, or unconfirmed orders.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={scanReconciliation}
                disabled={scanning}
                className="btn btn-ghost text-xs py-1.5 px-3 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                <span>Rescan</span>
              </button>

              {discrepancies.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleAutoFix()}
                  disabled={fixing}
                  className="btn btn-primary text-xs py-1.5 px-4"
                >
                  {fixing ? 'Fixing...' : 'Auto-Fix All Discrepancies'}
                </button>
              )}
            </div>
          </div>

          {scanning ? (
            <div className="py-12 text-center text-xs text-[var(--ink-muted)]">
              Auditing orders against payment records...
            </div>
          ) : discrepancies.length === 0 ? (
            <div className="card p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
              <h4 className="font-serif text-base font-semibold text-[var(--ink-dark)]">
                All Payments Fully Reconciled
              </h4>
              <p className="text-xs text-[var(--ink-soft)] max-w-sm mx-auto">
                No ledger discrepancies found. Every paid order has a verified payment transaction, and no captured funds remain unclaimed.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {discrepancies.map((d) => (
                <div
                  key={d.id}
                  className="card border-amber-300 bg-amber-50/20 dark:bg-amber-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-semibold text-[var(--ink-dark)]">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                      <span>Order #{d.orderNumber}</span>
                      <span className="font-mono text-[var(--ink-soft)] font-mono-data">({formatPrice(d.amount)})</span>
                    </div>
                    <p className="text-[var(--ink-mid)] pl-6">{d.description}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAutoFix(d.orderId, d.paymentId)}
                    disabled={fixing}
                    className="btn btn-primary text-xs py-1.5 px-4 self-start sm:self-center shrink-0"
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

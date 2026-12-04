'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCartStore } from '@/store/cart-store';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';
import { ShieldAlert, CheckCircle2, XCircle, Clock, AlertTriangle, ArrowLeft } from 'lucide-react';

function PaymentSimulatorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const clearCart = useCartStore((state) => state.clearCart);

  const orderId = searchParams.get('orderId') || '';
  const orderNumber = searchParams.get('orderNumber') || '';
  const providerOrderId = searchParams.get('providerOrderId') || '';
  const amountStr = searchParams.get('amount') || '0';
  const amount = parseInt(amountStr, 10);

  const [processing, setProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSimulatedSuccess = async () => {
    setProcessing(true);
    setStatusMessage('Simulating payment authorization...');
    setError(null);

    try {
      const randomSuffix = Math.random().toString(36).substring(2, 10);
      const paymentId = `pay_SIM_${randomSuffix}`;

      const sigRes = await fetch('/api/payments/simulate-signature', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: providerOrderId,
          paymentId,
        }),
      });

      const sigData = await sigRes.json();
      if (!sigRes.ok || !sigData.signature) {
        throw new Error('Failed to generate test signature');
      }

      setStatusMessage('Verifying payment signature...');

      const verifyRes = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          providerOrderId,
          paymentId,
          signature: sigData.signature,
        }),
      });

      const verifyData = await verifyRes.json();
      if (!verifyRes.ok) {
        throw new Error(verifyData.error || 'Signature verification failed');
      }

      clearCart();
      router.push(PATHS.orderConfirmed(orderNumber));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Verification failed');
      setProcessing(false);
      setStatusMessage(null);
    }
  };

  const handleSimulatedFailure = async () => {
    setProcessing(true);
    setStatusMessage('Simulating payment decline...');
    setError(null);

    try {
      await fetch('/api/payments/fail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          reason: 'Bank decline simulation (Insufficient test balance)',
        }),
      });

      setError('Payment declined. Reserved items have been released back to stock.');
    } catch {
      setError('Payment failed.');
    } finally {
      setProcessing(false);
      setStatusMessage(null);
    }
  };

  const handleUserCancelled = async () => {
    setProcessing(true);
    try {
      await fetch('/api/payments/fail', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          reason: 'cancelled',
        }),
      });
      router.push(PATHS.cart);
    } catch {
      router.push(PATHS.cart);
    }
  };

  if (!orderId || !providerOrderId) {
    return (
      <div className="max-w-md mx-auto p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-[#8C6205] mx-auto" aria-hidden="true" />
        <h1 className="text-xl font-semibold text-[#231C10]">
          Invalid Payment Session
        </h1>
        <p className="text-xs text-[#4A3E2D]">
          No active payment attempt was found. Please return to your cart.
        </p>
        <button
          type="button"
          onClick={() => router.push(PATHS.cart)}
          className="btn-primary text-xs min-h-[44px] px-5"
        >
          Return to Cart
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-10 px-4 sm:px-6">
      <div className="mb-5 p-4 bg-[#F8EED3] border border-[#DEC99C] rounded-lg text-xs text-[#2E2518] flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-[#8C6205] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold text-sm text-[#4A3200]">
            Payment Simulator (Test Mode)
          </p>
          <p className="text-[#4A3E2D] leading-relaxed">
            No real money is charged. Use this screen to test payment confirmation, failure handling, and stock reservation.
          </p>
        </div>
      </div>

      <div className="bg-[#FFFDF8] border border-[#DEC99C] rounded-lg overflow-hidden">
        <div className="p-5 bg-[#9E7205] text-white flex items-center justify-between">
          <div>
            <span className="text-[10px] uppercase tracking-widest text-[#FAF7EE] font-semibold">
              Test Checkout
            </span>
            <h1 className="text-lg font-semibold text-white">KC Art Works</h1>
          </div>
          <div className="text-right">
            <span className="text-[11px] text-[#FAF7EE] block">Amount</span>
            <span className="text-xl font-bold text-white">{formatPrice(amount)}</span>
          </div>
        </div>

        <div className="px-5 py-2.5 bg-[#F5EFE0] border-b border-[#DEC99C] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A3E2D]">
          <span>
            Order: <strong className="text-[#231C10]">{orderNumber}</strong>
          </span>
          <span className="text-[11px] text-[#7A694F] font-mono">{providerOrderId}</span>
        </div>

        <div className="p-5 space-y-5">
          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="p-3 bg-[#F8EED3] border border-[#DEC99C] rounded-md text-xs text-[#4A3200] flex items-center gap-2"
            >
              <Clock className="w-4 h-4 text-[#8C6205] animate-spin shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
            >
              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#7A694F]">
              Test Actions:
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleSimulatedSuccess}
                disabled={processing}
                className="btn-primary min-h-[44px] px-4 py-3 text-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>Pay &amp; Confirm</span>
              </button>

              <button
                type="button"
                onClick={handleSimulatedFailure}
                disabled={processing}
                className="btn-secondary min-h-[44px] text-xs py-3 text-red-600 border-red-200 hover:bg-red-50 flex items-center justify-center gap-1.5"
              >
                <XCircle className="w-4 h-4" aria-hidden="true" />
                <span>Simulate Failure</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleUserCancelled}
              disabled={processing}
              className="w-full min-h-[44px] text-xs text-[#7A694F] hover:text-[#231C10] py-2 flex items-center justify-center gap-1.5 transition-colors focus-ring rounded-md"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cancel and return to cart</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSimulatorPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto p-12 text-center text-xs text-[#7A694F]">
          Loading payment simulator...
        </div>
      }
    >
      <PaymentSimulatorContent />
    </Suspense>
  );
}

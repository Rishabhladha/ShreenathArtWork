'use client';

import React, { useState } from 'react';
import { Bell, X, CheckCircle2, AlertCircle } from 'lucide-react';

interface BackInStockModalProps {
  isOpen: boolean;
  onClose: () => void;
  variantId: string;
  artworkTitle: string;
  size: string;
  frame: string;
}

export function BackInStockModal({
  isOpen,
  onClose,
  variantId,
  artworkTitle,
  size,
  frame,
}: BackInStockModalProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/stock-subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantId, email }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMessage(data.message);
      } else {
        setErrorMessage(data.error || 'Failed to register subscription');
      }
    } catch {
      setErrorMessage('Network error occurred. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Restock Notification Request"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1613]/70 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-white rounded-md border border-[#D9CDB8] shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-200">
        <div className="flex items-start justify-between border-b border-[#EDE6DA] pb-3">
          <div className="flex items-center gap-2 text-[#B58A3C]">
            <Bell className="w-5 h-5" />
            <h3 className="font-serif text-lg font-semibold text-[#1A1613]">
              Notify Me When Available
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#8A8175] hover:text-[#1A1613] rounded-xs"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1 text-xs text-[#5C554C]">
          <p className="font-semibold text-[#1A1613]">{artworkTitle}</p>
          <p className="text-[#8A8175]">
            Option: {size} • {frame}
          </p>
          <p className="pt-2 leading-relaxed">
            Our devotional paintings are meticulously painted by Nathdwara artists. Enter your email below to receive an immediate alert when this artwork piece is restocked.
          </p>
        </div>

        {successMessage ? (
          <div className="p-4 bg-[#4F6B57]/10 border border-[#4F6B57] rounded-sm text-xs text-[#4F6B57] space-y-2">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Subscription Confirmed</span>
            </div>
            <p>{successMessage}</p>
            <div className="pt-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-primary text-xs py-1.5 px-4"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="flex items-center gap-2 text-xs text-[#A63A2B] p-2 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#1A1613] mb-1">
                Your Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="collector@example.com"
                className="w-full px-3 py-2 text-sm bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-secondary text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary text-xs py-2 px-5 disabled:opacity-50"
              >
                {loading ? 'Subscribing...' : 'Notify Me'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

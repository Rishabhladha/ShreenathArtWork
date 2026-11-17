'use client';

import React, { useState, useEffect } from 'react';
import { Truck, CheckCircle2, AlertCircle, Clock, MapPin } from 'lucide-react';

interface PincodeEstimatorProps {
  className?: string;
}

export function PincodeEstimator({ className = '' }: PincodeEstimatorProps) {
  const [pincode, setPincode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    pincode: string;
    city?: string;
    state?: string;
    zone: string;
    codAvailable: boolean;
    estimatedDeliveryText: string;
    message: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const checkPincode = async (code: string) => {
    const clean = code.replace(/\D/g, '');
    if (clean.length !== 6) {
      setError('Please enter a valid 6-digit Indian PIN code');
      setResult(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/pincode?code=${clean}`);
      const data = await res.json();
      if (res.ok) {
        setResult(data);
        try {
          localStorage.setItem('saw_collector_pincode', clean);
        } catch {
          // ignore
        }
      } else {
        setError(data.error || 'Delivery not serviceable to this PIN code');
        setResult(null);
      }
    } catch {
      setError('Unable to check delivery time. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Load saved pincode from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('saw_collector_pincode');
      if (saved && saved.length === 6) {
        queueMicrotask(() => {
          setPincode(saved);
          checkPincode(saved);
        });
      }
    } catch {
      // ignore
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    checkPincode(pincode);
  };

  return (
    <div className={`p-4 bg-white border border-[#D9CDB8] rounded-sm space-y-3 ${className}`}>
      <div className="flex items-center gap-2">
        <MapPin className="w-4 h-4 text-[#B58A3C]" />
        <span className="text-xs font-semibold uppercase tracking-wider text-[#1A1613]">
          Check Transit Time & COD to Your City
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            maxLength={6}
            value={pincode}
            onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '');
              setPincode(val);
              if (error) setError(null);
            }}
            placeholder="Enter 6-digit Indian PIN code"
            className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={loading || pincode.length !== 6}
          className="btn-secondary text-xs py-2 px-4 shrink-0 disabled:opacity-50"
        >
          {loading ? 'Checking...' : 'Check'}
        </button>
      </form>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-[#A63A2B]">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="space-y-1.5 pt-1 text-xs text-[#5C554C] border-t border-[#EDE6DA]">
          <div className="flex items-center gap-2 text-[#4F6B57] font-semibold">
            <CheckCircle2 className="w-4 h-4 text-[#4F6B57] shrink-0" />
            <span>{result.estimatedDeliveryText}</span>
          </div>
          <p className="text-[11px] text-[#8A8175] pl-6">{result.message}</p>
          <div className="flex items-center gap-4 pl-6 pt-1 text-[11px]">
            <span className="inline-flex items-center gap-1 text-[#1A1613]">
              <Truck className="w-3 h-3 text-[#B58A3C]" /> Insured Wooden Box Packing
            </span>
            <span className="text-[#1A1613]">
              COD: {result.codAvailable ? (
                <span className="text-[#4F6B57] font-medium">Available</span>
              ) : (
                <span className="text-[#8A8175]">Prepaid Only</span>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

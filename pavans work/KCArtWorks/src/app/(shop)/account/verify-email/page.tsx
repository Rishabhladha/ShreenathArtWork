'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, CheckCircle2, AlertCircle, ArrowRight, RotateCw, ShieldCheck } from 'lucide-react';
import { PATHS, getSafeRedirectUrl } from '@/lib/paths';

function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email') || '';
  const callbackUrl = getSafeRedirectUrl(searchParams.get('callbackUrl'), PATHS.account.profile);

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(
    initialEmail
      ? `A 6-digit verification code has been dispatched to ${initialEmail}. Please check your inbox and spam folder.`
      : null
  );
  const [cooldown, setCooldown] = useState(60);
  const [verifiedSuccess, setVerifiedSuccess] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit numeric verification code.');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(PATHS.api.auth.verifyEmail.verifyOtp, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: cleanOtp }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid verification code');
      }

      setVerifiedSuccess(true);
      setMessage('Email verified successfully! Preparing your account...');

      setTimeout(() => {
        window.location.href = callbackUrl.startsWith('/checkout')
          ? PATHS.account.login(callbackUrl)
          : callbackUrl;
      }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to verify code');
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setResending(true);

    try {
      const res = await fetch(PATHS.api.auth.verifyEmail.sendOtp, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to dispatch new code');
      }

      setMessage(`A fresh 6-digit code has been dispatched to ${email}.`);
      setCooldown(60);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not resend code');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 space-y-6">
      <div className="text-center space-y-2">
        <div className="w-12 h-12 bg-[#F8EED3] text-[#8C6205] border border-[#DEC99C] rounded-lg flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10]">
          Verify Your Email
        </h1>
        <p className="text-sm text-[#4A3E2D]">
          Enter the 6-digit code sent to your inbox.
        </p>
      </div>

      <div className="p-6 sm:p-8 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-5">
        {verifiedSuccess ? (
          <div
            role="status"
            aria-live="polite"
            className="p-6 bg-emerald-50 border border-emerald-200 rounded-md text-center space-y-2"
          >
            <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-emerald-700">
              Email Verified
            </p>
            <p className="text-xs text-[#4A3E2D]">
              Your account is active. Redirecting...
            </p>
          </div>
        ) : (
          <>
            {error && (
              <div
                id="verify-error"
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {message && !error && (
              <div
                role="status"
                aria-live="polite"
                className="p-3 bg-[#F8EED3] border border-[#DEC99C] rounded-md text-xs text-[#4A3E2D] flex items-start gap-2"
              >
                <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#8C6205]" aria-hidden="true" />
                <span>{message}</span>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="verify-email" className="block text-xs font-medium text-[#4A3E2D]">
                  Email Address <span aria-hidden="true">*</span>
                </label>
                <input
                  id="verify-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FFFDF8] border border-[#DEC99C] rounded-md focus:border-[#9E7205] focus-ring text-[#231C10]"
                  placeholder="name@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="verify-otp" className="block text-xs font-medium text-[#4A3E2D]">
                    6-Digit Code <span aria-hidden="true">*</span>
                  </label>
                  <span className="text-[11px] text-[#7A694F]">Valid for 10 min</span>
                </div>
                <input
                  id="verify-otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? 'verify-error' : undefined}
                  className="w-full min-h-[48px] px-3 py-2.5 text-center font-mono text-xl tracking-[0.4em] bg-[#FFFDF8] border border-[#DEC99C] rounded-md focus:border-[#9E7205] focus-ring text-[#231C10] font-bold"
                  placeholder="------"
                  autoComplete="one-time-code"
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <span>{loading ? 'Verifying...' : 'Verify Email'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="pt-3 border-t border-[#DEC99C] flex flex-wrap items-center justify-between gap-2 text-xs text-[#4A3E2D]">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={cooldown > 0 || resending}
                className="min-h-[40px] px-2 text-[#8C6205] hover:underline disabled:text-[#7A694F] disabled:no-underline flex items-center gap-1.5 font-medium focus-ring rounded-md"
              >
                <RotateCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                </span>
              </button>

              <Link
                href={PATHS.account.login(callbackUrl)}
                className="min-h-[40px] px-2 inline-flex items-center text-[#4A3E2D] hover:text-[#8C6205] hover:underline focus-ring rounded-md"
              >
                Back to Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto p-12 text-center text-xs text-[#7A694F]">
          Loading...
        </div>
      }
    >
      <VerifyEmailForm />
    </Suspense>
  );
}

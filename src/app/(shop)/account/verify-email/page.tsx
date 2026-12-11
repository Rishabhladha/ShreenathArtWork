'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, CheckCircle2, AlertCircle, ArrowRight, RotateCw, ShieldCheck, Lock } from 'lucide-react';
import { PATHS, getSafeRedirectUrl } from '@/lib/paths';

function VerifyEmailForm() {
  const searchParams = useSearchParams();
  const initialEmail = (searchParams.get('email') || '').trim().toLowerCase();
  const isEmailLocked = Boolean(initialEmail);
  const callbackUrl = getSafeRedirectUrl(searchParams.get('callbackUrl'), PATHS.account.profile);

  const [email, setEmail] = useState(initialEmail);
  const targetEmail = isEmailLocked ? initialEmail : email.trim().toLowerCase();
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

  const loginSuccessUrl = (() => {
    const params = new URLSearchParams();
    params.set('callbackUrl', callbackUrl);
    params.set('verified', '1');
    if (targetEmail) params.set('email', targetEmail);
    return `/account/login?${params.toString()}`;
  })();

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

    if (!targetEmail) {
      setError('Please enter your email address.');
      return;
    }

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
        body: JSON.stringify({ email: targetEmail, otp: cleanOtp }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid verification code');
      }

      setVerifiedSuccess(true);
      setMessage('Account confirmed and email verified! Redirecting to sign in...');

      setTimeout(() => {
        window.location.href = loginSuccessUrl;
      }, 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to verify code');
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0 || resending || !targetEmail) return;
    setError(null);
    setResending(true);

    try {
      const res = await fetch(PATHS.api.auth.verifyEmail.sendOtp, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to dispatch new code');
      }

      setMessage(`A fresh 6-digit code has been dispatched to ${targetEmail}.`);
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
        <div className="w-12 h-12 bg-blue-50 text-blue-600 border border-blue-200 rounded-lg flex items-center justify-center mx-auto">
          <ShieldCheck className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Verify Your Email
        </h1>
        <p className="text-sm text-slate-600">
          Enter the 6-digit code sent to your inbox.
        </p>
      </div>

      <div className="p-6 sm:p-8 bg-white border border-slate-200 rounded-lg space-y-5">
        {verifiedSuccess ? (
          <div
            role="status"
            aria-live="polite"
            className="p-6 bg-emerald-50 border border-emerald-200 rounded-md text-center space-y-3"
          >
            <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-emerald-800">
              Account Created &amp; Email Verified
            </p>
            <p className="text-xs text-slate-600">
              Your account is confirmed for <strong>{targetEmail}</strong>. Redirecting to sign in...
            </p>
            <div className="pt-1">
              <Link
                href={loginSuccessUrl}
                className="btn-primary inline-flex items-center justify-center gap-1.5 text-xs min-h-[40px] px-5"
              >
                <span>Continue to Sign In</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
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
                className="p-3 bg-blue-50 border border-blue-200 rounded-md text-xs text-slate-700 flex items-start gap-2"
              >
                <Mail className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" aria-hidden="true" />
                <span>{message}</span>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="verify-email" className="block text-xs font-medium text-slate-700">
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  {isEmailLocked && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      <span>Fixed</span>
                    </span>
                  )}
                </div>
                <input
                  id="verify-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  spellCheck={false}
                  required
                  readOnly={isEmailLocked}
                  aria-readonly={isEmailLocked || undefined}
                  tabIndex={isEmailLocked ? -1 : undefined}
                  value={isEmailLocked ? initialEmail : email}
                  onChange={(e) => {
                    if (!isEmailLocked) setEmail(e.target.value);
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-md focus-ring ${
                    isEmailLocked
                      ? 'bg-slate-50 text-slate-600 cursor-not-allowed'
                      : 'bg-white text-slate-900 focus:border-blue-600'
                  }`}
                  placeholder="name@example.com"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="verify-otp" className="block text-xs font-medium text-slate-700">
                    6-Digit Code <span aria-hidden="true">*</span>
                  </label>
                  <span className="text-[11px] text-slate-500">Valid for 10 min</span>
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
                  className="w-full min-h-[48px] px-3 py-2.5 text-center font-mono text-xl tracking-[0.4em] bg-white border border-slate-200 rounded-md focus:border-blue-600 focus-ring text-slate-900 font-bold"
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

            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={cooldown > 0 || resending}
                className="min-h-[40px] px-2 text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline flex items-center gap-1.5 font-medium focus-ring rounded-md"
              >
                <RotateCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                </span>
              </button>

              <Link
                href={PATHS.account.login(callbackUrl)}
                className="min-h-[40px] px-2 inline-flex items-center text-slate-700 hover:text-blue-600 hover:underline focus-ring rounded-md"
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
        <div className="max-w-md mx-auto p-12 text-center text-xs text-slate-500">
          Loading...
        </div>
      }
    >
      <VerifyEmailForm />
    </Suspense>
  );
}

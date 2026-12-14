'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, CheckCircle2, AlertCircle, ArrowRight, RotateCw, ShieldCheck, Lock, Clock } from 'lucide-react';
import { PATHS, getSafeRedirectUrl } from '@/lib/paths';
import { OtpDigitInput } from '@/components/common/OtpDigitInput';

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
  const [expirySeconds, setExpirySeconds] = useState(600);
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

  useEffect(() => {
    if (expirySeconds <= 0 || verifiedSuccess) return;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [expirySeconds, verifiedSuccess]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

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
      setExpirySeconds(600);
      setOtp('');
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

      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_8px_30px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="p-6 sm:p-8 space-y-5">
        {verifiedSuccess ? (
          <div
            role="status"
            aria-live="polite"
            className="p-6 bg-emerald-50 border border-emerald-200 rounded-lg text-center space-y-3"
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
                className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {message && !error && (
              <div
                role="status"
                aria-live="polite"
                className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-slate-700 flex items-start gap-2.5"
              >
                <Mail className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" aria-hidden="true" />
                <span>{message}</span>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="verify-email" className="block text-xs font-medium text-slate-700">
                    Email Address <span aria-hidden="true">*</span>
                  </label>
                  {isEmailLocked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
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
                  className={`w-full min-h-[44px] px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus-ring ${
                    isEmailLocked
                      ? 'bg-slate-50 text-slate-700 font-medium cursor-not-allowed'
                      : 'bg-white text-slate-900 focus:border-blue-600'
                  }`}
                  placeholder="name@example.com"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="verify-otp" className="block text-xs font-medium text-slate-700">
                    6-Digit Verification Code <span aria-hidden="true">*</span>
                  </label>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                      expirySeconds > 0 ? 'text-slate-500' : 'text-red-600'
                    }`}
                  >
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {expirySeconds > 0 ? `Expires in ${formatTimer(expirySeconds)}` : 'Code expired'}
                    </span>
                  </span>
                </div>
                <OtpDigitInput
                  id="verify-otp"
                  value={otp}
                  onChange={setOtp}
                  disabled={loading}
                  hasError={Boolean(error)}
                  describedBy={error ? 'verify-error' : undefined}
                  autoFocus
                />
                <p className="text-[11px] text-slate-500">
                  Tip: You can paste all 6 digits directly into the first box.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full btn-primary min-h-[48px] text-sm font-semibold py-3 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{loading ? 'Verifying...' : 'Verify Email'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={cooldown > 0 || resending}
                className="min-h-[40px] px-2.5 text-blue-600 hover:bg-blue-50 disabled:text-slate-400 disabled:hover:bg-transparent flex items-center gap-1.5 font-medium focus-ring rounded-md transition-colors"
              >
                <RotateCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend Code'}
                </span>
              </button>

              <Link
                href={PATHS.account.login(callbackUrl)}
                className="min-h-[40px] px-2.5 inline-flex items-center text-slate-600 hover:text-blue-600 hover:underline focus-ring rounded-md"
              >
                Back to Sign In
              </Link>
            </div>
          </>
        )}
        </div>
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

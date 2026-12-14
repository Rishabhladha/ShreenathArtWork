'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Mail,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Lock,
  Clock,
} from 'lucide-react';
import { PATHS } from '@/lib/paths';
import { PasswordInput } from '@/components/common/PasswordInput';
import { OtpDigitInput } from '@/components/common/OtpDigitInput';

type ResetStep = 'EMAIL' | 'OTP' | 'NEW_PASSWORD' | 'SUCCESS';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<ResetStep>('EMAIL');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(600);
  const [devCodeHint, setDevCodeHint] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (step !== 'OTP' || expirySeconds <= 0) return;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step, expirySeconds]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch(PATHS.api.auth.resetPassword.sendOtp, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to send verification code.');
      }

      if (process.env.NODE_ENV !== 'production' && data.devOtp) {
        setDevCodeHint(data.devOtp);
      }

      setStep('OTP');
      setResendCooldown(60);
      setExpirySeconds(600);
      setOtp('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error sending verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOtp = otp.trim();

    if (!cleanOtp || cleanOtp.length !== 6) {
      setError('Please enter the full 6-digit numeric verification code.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch(PATHS.api.auth.resetPassword.verifyOtp, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: cleanOtp,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Invalid verification code.');
      }

      setStep('NEW_PASSWORD');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to verify code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    if (newPassword.length > 72) {
      setError('Password cannot exceed 72 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch(PATHS.api.auth.resetPassword.reset, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset password.');
      }

      setStep('SUCCESS');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 space-y-6">
      <div className="text-center space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          {step === 'SUCCESS' ? 'Password Updated' : 'Reset Password'}
        </h1>
        <p className="text-sm text-slate-600">
          {step === 'EMAIL' && 'Enter your email to receive a 6-digit verification code.'}
          {step === 'OTP' && `Enter the 6-digit code sent to ${email}.`}
          {step === 'NEW_PASSWORD' && 'Choose a new password for your account.'}
          {step === 'SUCCESS' && 'Your password has been updated.'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl shadow-[0_8px_30px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="p-6 sm:p-8 space-y-5">
        {error && (
          <div
            id="forgot-error"
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {process.env.NODE_ENV !== 'production' && devCodeHint && step === 'OTP' && (
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-md text-xs text-slate-900 flex items-center justify-between">
            <span>
              Dev Code: <strong className="font-mono text-sm">{devCodeHint}</strong>
            </span>
            <button
              type="button"
              onClick={() => setOtp(devCodeHint)}
              className="min-h-[36px] px-2 text-xs underline font-semibold text-blue-600 hover:text-blue-700 focus-ring rounded-sm"
            >
              Auto-fill
            </button>
          </div>
        )}

        {step === 'EMAIL' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="forgot-email" className="block text-xs font-medium text-slate-700">
                Registered Email <span aria-hidden="true">*</span>
              </label>
              <input
                id="forgot-email"
                name="email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'forgot-error' : undefined}
                placeholder="name@example.com"
                className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-md focus:border-blue-600 focus-ring text-slate-900"
                autoFocus
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Mail className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Sending Code...' : 'Send 6-Digit Code'}</span>
            </button>

            <div className="pt-2 text-center">
              <Link
                href={PATHS.account.login()}
                className="min-h-[40px] px-2 text-xs text-slate-500 hover:text-blue-600 inline-flex items-center gap-1.5 focus-ring rounded-md"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </form>
        )}

        {step === 'OTP' && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="forgot-otp" className="block text-xs font-medium text-slate-700">
                  6-Digit Code <span aria-hidden="true">*</span>
                </label>
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium tabular-nums ${
                      expirySeconds > 0 ? 'text-slate-500' : 'text-red-600'
                    }`}
                  >
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    <span>{expirySeconds > 0 ? formatTimer(expirySeconds) : 'Expired'}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('EMAIL');
                      setError(null);
                    }}
                    className="min-h-[32px] px-1.5 text-xs text-blue-600 hover:underline focus-ring rounded-sm"
                  >
                    Change Email
                  </button>
                </div>
              </div>
              <OtpDigitInput
                id="forgot-otp"
                value={otp}
                onChange={setOtp}
                disabled={loading}
                hasError={Boolean(error)}
                describedBy={error ? 'forgot-error' : 'forgot-otp-hint'}
                autoFocus
              />
              <p id="forgot-otp-hint" className="text-[11px] text-slate-500 text-center">
                Code is valid for 10 minutes. Tip: paste all 6 digits directly.
              </p>
            </div>

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Verifying...' : 'Verify Code'}</span>
            </button>

            <div className="flex items-center justify-between pt-2 text-xs">
              <button
                type="button"
                onClick={() => setStep('EMAIL')}
                className="min-h-[40px] px-2 text-slate-500 hover:text-slate-900 flex items-center gap-1 focus-ring rounded-md"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back</span>
              </button>

              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={() => handleSendOtp()}
                className="min-h-[40px] px-2 text-blue-600 hover:underline disabled:opacity-50 disabled:no-underline flex items-center gap-1.5 font-medium focus-ring rounded-md"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                </span>
              </button>
            </div>
          </form>
        )}

        {step === 'NEW_PASSWORD' && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="forgot-new-password" className="block text-xs font-medium text-slate-700">
                New Password (min 8 characters) <span aria-hidden="true">*</span>
              </label>
              <PasswordInput
                id="forgot-new-password"
                name="newPassword"
                autoComplete="new-password"
                required
                maxLength={72}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'forgot-error' : undefined}
                className="min-h-[44px] py-2 text-sm bg-white border-slate-200 text-slate-900"
                placeholder="Enter new password"
                autoFocus
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="forgot-confirm-password" className="block text-xs font-medium text-slate-700">
                Confirm New Password <span aria-hidden="true">*</span>
              </label>
              <PasswordInput
                id="forgot-confirm-password"
                name="confirmPassword"
                autoComplete="new-password"
                required
                maxLength={72}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'forgot-error' : undefined}
                className="min-h-[44px] py-2 text-sm bg-white border-slate-200 text-slate-900"
                placeholder="Re-type new password"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !newPassword || !confirmPassword}
              className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? 'Updating...' : 'Save New Password'}</span>
            </button>
          </form>
        )}

        {step === 'SUCCESS' && (
          <div role="status" aria-live="polite" className="space-y-4 text-center py-2">
            <div className="w-12 h-12 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-900">
                Password Updated
              </h2>
              <p className="text-sm text-slate-600">
                Your password has been updated. You can now sign in.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href={PATHS.account.login()}
                className="btn-primary w-full min-h-[48px] text-sm py-3 flex items-center justify-center gap-2"
              >
                <span>Sign In</span>
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

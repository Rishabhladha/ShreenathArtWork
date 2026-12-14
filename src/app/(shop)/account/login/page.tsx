'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authClient, signIn, useSession } from '@/lib/auth-client';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { PATHS, getSafeRedirectUrl } from '@/lib/paths';
import { PasswordInput } from '@/components/common/PasswordInput';

function LoginForm() {
  const searchParams = useSearchParams();
  const rawCallbackUrl = searchParams.get('callbackUrl');
  const callbackUrl = getSafeRedirectUrl(rawCallbackUrl, PATHS.account.profile);
  const justVerified = searchParams.get('verified') === '1';
  const prefilledEmail = searchParams.get('email') || '';

  const { data: session, isPending } = useSession();

  const [email, setEmail] = useState(prefilledEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // If already authenticated, redirect smoothly
  useEffect(() => {
    if (!isPending && session?.user && session.user.isActive !== false) {
      if (
        (session.user.role === 'OWNER' || session.user.role === 'STAFF') &&
        (!rawCallbackUrl || callbackUrl === PATHS.account.profile)
      ) {
        window.location.href = PATHS.admin.dashboard;
      } else {
        window.location.href = callbackUrl;
      }
    }
  }, [isPending, session, rawCallbackUrl, callbackUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const { error: authError } = await signIn.email({
        email: cleanEmail,
        password,
      });

      if (authError) {
        setError(authError.message || 'Invalid email address or password. Please verify your details.');
        setSubmitting(false);
      } else {
        const { data: sessionData } = await authClient.getSession();

        if (
          (sessionData?.user?.role === 'OWNER' || sessionData?.user?.role === 'STAFF') &&
          (!rawCallbackUrl || callbackUrl === PATHS.account.profile)
        ) {
          window.location.href = PATHS.admin.dashboard;
          return;
        }

        window.location.href = callbackUrl;
      }
    } catch {
      setError('An unexpected error occurred during sign in. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 space-y-6">
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          Sign In
        </h1>
      </div>

      <div className="p-6 sm:p-8 bg-white border border-slate-200 rounded-lg space-y-5">
        {justVerified && !error && (
          <div
            role="status"
            aria-live="polite"
            className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>Your email is verified and your account is confirmed. Please sign in to continue.</span>
          </div>
        )}

        {error && (
          <div
            id="login-error"
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
              Email Address <span aria-hidden="true">*</span>
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'login-error' : undefined}
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-md focus:border-blue-600 focus-ring text-slate-900"
              placeholder="name@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                Password <span aria-hidden="true">*</span>
              </label>
              <Link
                href={PATHS.account.forgotPassword}
                className="min-h-[36px] inline-flex items-center text-xs text-blue-600 hover:text-blue-700 hover:underline focus-ring rounded-sm"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'login-error' : undefined}
              className="min-h-[44px] py-2 text-sm bg-white border-slate-200 text-slate-900"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Lock className="w-4 h-4 text-blue-100" aria-hidden="true" />
            <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 text-center text-xs text-slate-600">
          <span>Don&apos;t have an account? </span>
          <Link
            href={
              rawCallbackUrl
                ? `${PATHS.account.register}?callbackUrl=${encodeURIComponent(callbackUrl)}`
                : PATHS.account.register
            }
            className="inline-flex items-center min-h-[36px] px-1 text-blue-600 font-semibold hover:underline focus-ring rounded-sm"
          >
            Register
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto p-12 text-center text-xs text-slate-500">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

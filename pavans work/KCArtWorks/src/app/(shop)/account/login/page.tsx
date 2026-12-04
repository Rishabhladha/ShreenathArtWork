'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { authClient, signIn, useSession } from '@/lib/auth-client';
import { AlertCircle, Lock } from 'lucide-react';
import { PATHS, getSafeRedirectUrl } from '@/lib/paths';
import { PasswordInput } from '@/components/common/PasswordInput';

function LoginForm() {
  const searchParams = useSearchParams();
  const rawCallbackUrl = searchParams.get('callbackUrl');
  const callbackUrl = getSafeRedirectUrl(rawCallbackUrl, PATHS.account.profile);

  const { data: session, isPending } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // If already authenticated, redirect smoothly
  useEffect(() => {
    if (!isPending && session?.user) {
      if (session.user.role === 'OWNER' || session.user.role === 'STAFF') {
        window.location.href = PATHS.admin.dashboard;
      } else {
        window.location.href = callbackUrl;
      }
    }
  }, [isPending, session, callbackUrl]);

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
        <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10]">
          Sign In
        </h1>
      </div>

      <div className="p-6 sm:p-8 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-5">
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
            <label htmlFor="login-email" className="block text-xs font-medium text-[#4A3E2D]">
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
              className="w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FFFDF8] border border-[#DEC99C] rounded-md focus:border-[#9E7205] focus-ring text-[#231C10]"
              placeholder="name@example.com"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label htmlFor="login-password" className="block text-xs font-medium text-[#4A3E2D]">
                Password <span aria-hidden="true">*</span>
              </label>
              <Link
                href={PATHS.account.forgotPassword}
                className="min-h-[36px] inline-flex items-center text-xs text-[#8C6205] hover:text-[#7D5903] hover:underline focus-ring rounded-sm"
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
              className="min-h-[44px] py-2 text-sm bg-[#FFFDF8] border-[#DEC99C] text-[#231C10]"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Lock className="w-4 h-4 text-[#FAF7EE]" aria-hidden="true" />
            <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-[#DEC99C] text-center text-xs text-[#4A3E2D]">
          <span>Don&apos;t have an account? </span>
          <Link
            href={
              rawCallbackUrl
                ? `${PATHS.account.register}?callbackUrl=${encodeURIComponent(callbackUrl)}`
                : PATHS.account.register
            }
            className="inline-flex items-center min-h-[36px] px-1 text-[#8C6205] font-semibold hover:underline focus-ring rounded-sm"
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
        <div className="max-w-md mx-auto p-12 text-center text-xs text-[#7A694F]">
          Loading...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

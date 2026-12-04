'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { signIn, signOut, useSession } from '@/lib/auth-client';
import { Shield, Lock, AlertCircle, LogOut, Info } from 'lucide-react';
import { PATHS, getSafeRedirectUrl } from '@/lib/paths';
import { PasswordInput } from '@/components/common/PasswordInput';
import { AdminThemeToggle } from '@/components/admin/AdminThemeToggle';

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const callbackUrl = getSafeRedirectUrl(searchParams.get('callbackUrl'), PATHS.admin.dashboard);
  const urlError = searchParams.get('error');

  const { data: session, isPending } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    urlError === 'unauthorized'
      ? 'This account does not have administrator access.'
      : null
  );
  const [submitting, setSubmitting] = useState(false);

  // If already authenticated as an administrator, navigate to dashboard
  useEffect(() => {
    if (!isPending && session?.user) {
      if (session.user.role === 'OWNER' || session.user.role === 'STAFF') {
        window.location.href = callbackUrl;
      }
    }
  }, [isPending, session, callbackUrl]);

  const isCustomerLoggedIn =
    !isPending &&
    session?.user &&
    session.user.role !== 'OWNER' &&
    session.user.role !== 'STAFF';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const { error: authError } = await signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });

      if (authError) {
        setError(authError.message || 'Invalid email address or password. Please verify your administrator credentials.');
        setSubmitting(false);
        return;
      }

      // Hard redirect to admin dashboard. The server-side layout and page
      // verify OWNER/STAFF role from the fresh cookie directly.
      window.location.href = callbackUrl;
    } catch {
      setError('Unable to sign in. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen relative flex items-center justify-center px-4 py-12">
      <div className="fixed top-4 right-4 z-20">
        <AdminThemeToggle />
      </div>
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-[#9E7205] text-white rounded-lg flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-[#231C10] dark:text-neutral-100">
            Admin Sign In
          </h1>
        </div>

        <div className="p-6 sm:p-8 bg-[#FFFDF8] dark:bg-neutral-900 border border-[#DEC99C] dark:border-neutral-800 rounded-lg space-y-5">
          {isCustomerLoggedIn && (
            <div className="p-3.5 bg-[#F8EED3] dark:bg-[#C59B27]/15 border border-[#DEC99C] dark:border-[#C59B27]/30 rounded-md text-xs text-[#4A3E2D] dark:text-neutral-300 space-y-2">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#8C6205] dark:text-[#E5C158]" />
                <div>
                  <p className="font-semibold text-[#231C10] dark:text-neutral-100">
                    Signed in as customer ({session.user.email})
                  </p>
                  <p className="text-[11px] text-[#4A3E2D] dark:text-neutral-400 mt-0.5">
                    Use an administrator account to continue.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#DEC99C] dark:border-[#C59B27]/30 flex items-center justify-between text-[11px]">
                <Link
                  href={PATHS.account.profile}
                  className="text-[#8C6205] dark:text-[#E5C158] hover:underline font-medium min-h-[36px] inline-flex items-center"
                >
                  Go to Account
                </Link>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="text-red-600 dark:text-red-400 hover:underline font-medium flex items-center gap-1 min-h-[36px] px-2"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/60 rounded-md text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#4A3E2D] dark:text-neutral-300">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FFFDF8] dark:bg-neutral-800 border border-[#DEC99C] dark:border-neutral-700 rounded-md focus:border-[#9E7205] dark:focus:border-[#B8860B] focus-ring text-[#231C10] dark:text-neutral-100 placeholder:text-[#7A694F] dark:placeholder:text-neutral-500"
                placeholder="owner@kcartworks.com"
                autoComplete="email"
              />
            </div>

            <PasswordInput
              id="admin-password"
              label="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full btn-primary text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? 'Signing In...' : 'Sign In'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto p-12 text-center text-xs text-[#7A694F]">
          Loading...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}

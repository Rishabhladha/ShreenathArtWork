'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { signIn, signOut, useSession } from 'next-auth/react';
import { Shield, Lock, AlertCircle, ArrowRight, UserCheck, LogOut, Info } from 'lucide-react';
import { PATHS } from '@/lib/paths';
import { PasswordInput } from '@/components/common/PasswordInput';

function getSafeRedirectUrl(url: string | null, fallback: string): string {
  if (!url) return fallback;
  if (url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')) {
    return url;
  }
  return fallback;
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = getSafeRedirectUrl(searchParams.get('callbackUrl'), PATHS.admin.dashboard);
  const urlError = searchParams.get('error');

  const { data: session, status: sessionStatus } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(
    urlError === 'unauthorized'
      ? 'Access restricted. This account does not have administrator privileges (requires OWNER or STAFF role).'
      : null
  );
  const [submitting, setSubmitting] = useState(false);

  // If already authenticated as an administrator, navigate to dashboard
  useEffect(() => {
    if (sessionStatus === 'authenticated' && session?.user) {
      if (session.user.role === 'OWNER' || session.user.role === 'STAFF') {
        window.location.href = callbackUrl;
      }
    }
  }, [sessionStatus, session, callbackUrl]);

  const isCustomerLoggedIn =
    sessionStatus === 'authenticated' &&
    session?.user &&
    session.user.role !== 'OWNER' &&
    session.user.role !== 'STAFF';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await signIn('credentials', {
        redirect: false,
        email: email.trim().toLowerCase(),
        password,
      });

      if (res?.error) {
        setError('Invalid email address or password. Please verify your administrator credentials.');
        setSubmitting(false);
        return;
      }

      // Hard redirect to admin dashboard. The server-side layout and page
      // verify OWNER/STAFF role from the fresh cookie directly.
      window.location.href = callbackUrl;
    } catch {
      setError('An unexpected technical error occurred during admin authentication.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-[#0B132B] text-white rounded-md flex items-center justify-center mx-auto shadow-xs border border-[#172347]">
            <Shield className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <span className="text-[10px] uppercase tracking-widest text-[#D4AF37] font-sans font-semibold">
            Gallery Management
          </span>
          <h1 className="font-serif text-2xl font-bold text-[#0F172A]">
            Administrator Portal
          </h1>
          <p className="text-xs text-slate-500">
            SHREENATH ART WORK, Nathdwara
          </p>
        </div>

        <div className="admin-card p-6 sm:p-8 space-y-5 shadow-sm">
          {/* Active Customer Session Notice */}
          {isCustomerLoggedIn && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-md text-xs text-amber-800 space-y-2">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <p className="font-semibold text-[#0F172A]">
                    Signed in as Customer ({session.user.email})
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    To access backoffice management, please sign in with an authorized OWNER or STAFF account below.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between text-[11px]">
                <Link
                  href={PATHS.account.profile}
                  className="text-amber-800 hover:underline font-semibold"
                >
                  Go to Customer Account
                </Link>
                <button
                  type="button"
                  onClick={() => signOut({ redirect: false })}
                  className="text-rose-700 hover:underline font-semibold flex items-center gap-1"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-600">Admin Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-md focus:bg-white focus:border-[#D4AF37] focus:outline-none transition-colors text-[#0F172A]"
                placeholder="owner@shreenathartwork.com"
              />
            </div>

            <PasswordInput
              label="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter administrator password"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full admin-btn-primary text-xs py-2.5 flex items-center justify-center gap-2 disabled:opacity-60 shadow-xs"
            >
              <Lock className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>{submitting ? 'Authenticating Privileges...' : 'Sign In to Management'}</span>
            </button>
          </form>

          <div className="pt-3 border-t border-[#F1F5F9] text-center text-[11px] text-slate-500">
            <span>Need customer support or tracking? </span>
            <Link href={PATHS.trackOrder()} className="text-[#D4AF37] underline hover:text-[#B45309] font-medium">
              Track an order
            </Link>
            <span> • </span>
            <Link href={PATHS.account.login()} className="text-[#D4AF37] underline hover:text-[#B45309] font-medium">
              Customer login
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-md mx-auto p-12 text-center text-xs text-[#8A8175]">
          Loading administrator portal...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}

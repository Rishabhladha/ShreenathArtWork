'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema } from '@/lib/validators';
import { AlertCircle, UserPlus, CheckCircle2 } from 'lucide-react';
import { PasswordInput } from '@/components/common/PasswordInput';
import { PATHS } from '@/lib/paths';
import { z } from 'zod';

type RegisterFormData = z.infer<typeof registerSchema>;

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get('callbackUrl') || undefined;

  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterFormData) => {
    setServerError(null);
    try {
      const res = await fetch('/api/account/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Failed to register account');
      }

      setRegisteredEmail(data.email);
      setSuccess(true);
      setTimeout(() => {
        router.push(PATHS.account.verifyEmail(data.email, callbackUrl));
      }, 1500);
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Registration failed');
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FFFDF8] border rounded-md focus:border-[#9E7205] focus-ring text-[#231C10] transition-colors';

  return (
    <div className="max-w-md mx-auto px-4 py-12 sm:py-16 space-y-6">
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#231C10]">
          Create Account
        </h1>
      </div>

      <div className="p-6 sm:p-8 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-4">
        {serverError && (
          <div
            role="alert"
            className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        {success ? (
          <div
            role="status"
            aria-live="polite"
            className="p-6 bg-emerald-50 border border-emerald-200 rounded-md text-center space-y-2"
          >
            <CheckCircle2 className="w-8 h-8 text-emerald-700 mx-auto" aria-hidden="true" />
            <p className="text-base font-semibold text-[#231C10]">
              Account Created
            </p>
            <p className="text-xs text-[#4A3E2D]">
              We sent a 6-digit verification code to <strong>{registeredEmail}</strong>. Redirecting...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label htmlFor="register-name" className="block text-xs font-medium text-[#4A3E2D]">
                Full Name <span aria-hidden="true">*</span>
              </label>
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                {...register('name')}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'register-name-error' : undefined}
                className={`${inputClass} ${errors.name ? 'border-red-600' : 'border-[#DEC99C]'}`}
                placeholder="Full name"
              />
              {errors.name && (
                <p id="register-name-error" className="text-xs text-red-600">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="register-email" className="block text-xs font-medium text-[#4A3E2D]">
                Email Address <span aria-hidden="true">*</span>
              </label>
              <input
                id="register-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
                className={`${inputClass} ${errors.email ? 'border-red-600' : 'border-[#DEC99C]'}`}
                placeholder="name@example.com"
              />
              {errors.email && (
                <p id="register-email-error" className="text-xs text-red-600">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="register-phone" className="block text-xs font-medium text-[#4A3E2D]">
                Mobile Phone (Optional)
              </label>
              <input
                id="register-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                {...register('phone')}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'register-phone-error' : undefined}
                className={`${inputClass} ${errors.phone ? 'border-red-600' : 'border-[#DEC99C]'}`}
                placeholder="9079901405"
              />
              {errors.phone && (
                <p id="register-phone-error" className="text-xs text-red-600">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="register-password" className="block text-xs font-medium text-[#4A3E2D]">
                Password <span aria-hidden="true">*</span>
              </label>
              <PasswordInput
                id="register-password"
                autoComplete="new-password"
                {...register('password')}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'register-password-error' : undefined}
                className="min-h-[44px] py-2 text-sm bg-[#FFFDF8] border-[#DEC99C] text-[#231C10]"
                placeholder="Minimum 8 characters"
              />
              {errors.password && (
                <p id="register-password-error" className="text-xs text-red-600">
                  {errors.password.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full btn-primary min-h-[48px] text-sm py-3 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{isSubmitting ? 'Creating Account...' : 'Create Account'}</span>
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-[#DEC99C] text-center text-xs text-[#4A3E2D]">
          <span>Already have an account? </span>
          <Link
            href={callbackUrl ? PATHS.account.login(callbackUrl) : PATHS.account.login()}
            className="inline-flex items-center min-h-[36px] px-1 text-[#8C6205] font-semibold hover:underline focus-ring rounded-sm"
          >
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense
      fallback={
        <div className="max-w-md mx-auto p-12 text-center text-xs text-[#7A694F]">
          Loading...
        </div>
      }
    >
      <RegisterContent />
    </React.Suspense>
  );
}

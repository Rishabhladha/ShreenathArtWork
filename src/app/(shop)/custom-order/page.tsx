'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { customOrderSchema } from '@/lib/validators';
import { PATHS } from '@/lib/paths';
import { CheckCircle2, AlertCircle, Send } from 'lucide-react';
import { z } from 'zod';

type CustomOrderFormData = z.infer<typeof customOrderSchema>;

const COMMISSION_STEPS = [
  {
    step: '01',
    title: 'Consultation',
    description:
      'We review your dimensions, reference imagery, and choice of medium with our artists.',
  },
  {
    step: '02',
    title: 'Sketch & Preparation',
    description:
      'The layout and proportions are drafted on primed cloth or wasli paper for your approval.',
  },
  {
    step: '03',
    title: 'Hand Painting & Framing',
    description:
      'Executed with mineral colors, gold leaf, and framed in seasoned teak or rosewood.',
  },
];

function CustomOrderFormContent() {
  const searchParams = useSearchParams();
  const artworkParam = searchParams.get('artwork')?.trim() || '';

  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<CustomOrderFormData>({
    resolver: zodResolver(customOrderSchema),
    defaultValues: artworkParam
      ? {
          description: `Interested in a custom commission similar to "${artworkParam}". `,
        }
      : undefined,
  });

  useEffect(() => {
    if (artworkParam && !getValues('description')) {
      setValue('description', `Interested in a custom commission similar to "${artworkParam}". `);
    }
  }, [artworkParam, getValues, setValue]);

  const onSubmit = async (data: CustomOrderFormData) => {
    setServerError(null);
    try {
      const res = await fetch(PATHS.api.customOrder, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Failed to submit commission request');
      }

      setSubmitted(true);
      reset();
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Error submitting commission request');
    }
  };

  const inputClass =
    'w-full h-11 px-3.5 py-2 text-sm bg-white border rounded-md focus:border-blue-600 focus-ring text-slate-900 transition-colors leading-normal';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <h1 className="text-2xl sm:text-4xl font-bold text-slate-900">
          Custom Painting Request
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
          Request a made-to-order Pichwai or sanctum portrait painted to your exact dimensions, festival theme, or framing preferences.
        </p>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COMMISSION_STEPS.map((item) => (
          <li
            key={item.step}
            className="p-5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5"
          >
            <span className="font-mono text-xs font-bold text-blue-600 block">
              STEP {item.step}
            </span>
            <h2 className="text-sm font-semibold text-slate-900">{item.title}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
          </li>
        ))}
      </ol>

      <div className="p-6 sm:p-8 bg-white border border-slate-200 rounded-lg space-y-6">
        {submitted ? (
          <div
            role="status"
            aria-live="polite"
            className="p-8 bg-emerald-50 border border-emerald-200 rounded-md text-center space-y-3"
          >
            <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" aria-hidden="true" />
            <h2 className="text-xl font-semibold text-slate-900">
              Request Submitted
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Thank you for sharing your requirements. Our studio team will contact you within 24 hours.
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(false)}
              className="btn-secondary text-xs min-h-[44px] px-5 mt-2"
            >
              Submit Another Request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="border-b border-slate-200 pb-3">
              <h2 className="text-lg font-semibold text-slate-900">
                Artwork Specifications
              </h2>
            </div>

            {serverError && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <label htmlFor="custom-name" className="block text-xs font-medium text-slate-700">
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="custom-name"
                  type="text"
                  required
                  aria-required="true"
                  autoComplete="name"
                  {...register('name')}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'custom-name-error' : undefined}
                  className={`${inputClass} ${errors.name ? 'border-red-600' : 'border-slate-200'}`}
                />
                {errors.name && (
                  <p id="custom-name-error" className="text-xs text-red-600">
                    {errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-phone" className="block text-xs font-medium text-slate-700">
                  Mobile Phone <span aria-hidden="true">*</span>
                </label>
                <input
                  id="custom-phone"
                  type="tel"
                  required
                  aria-required="true"
                  inputMode="tel"
                  autoComplete="tel"
                  {...register('phone')}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? 'custom-phone-error' : undefined}
                  className={`${inputClass} ${errors.phone ? 'border-red-600' : 'border-slate-200'}`}
                  placeholder="10-digit number"
                />
                {errors.phone && (
                  <p id="custom-phone-error" className="text-xs text-red-600">
                    {errors.phone.message}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="custom-email" className="block text-xs font-medium text-slate-700">
                  Email Address <span aria-hidden="true">*</span>
                </label>
                <input
                  id="custom-email"
                  type="email"
                  required
                  aria-required="true"
                  autoComplete="email"
                  spellCheck={false}
                  {...register('email')}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'custom-email-error' : undefined}
                  className={`${inputClass} ${errors.email ? 'border-red-600' : 'border-slate-200'}`}
                />
                {errors.email && (
                  <p id="custom-email-error" className="text-xs text-red-600">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-medium" className="block text-xs font-medium text-slate-700">
                  Preferred Medium
                </label>
                <select
                  id="custom-medium"
                  {...register('medium')}
                  className={`${inputClass} border-slate-200 truncate`}
                >
                  <option value="Natural stone and vegetable pigments on cotton cloth">
                    Stone pigments on cotton (Pichwai)
                  </option>
                  <option value="Stone pigment and pure gold foil on wasli paper">
                    Stone pigment &amp; gold foil on wasli (Miniature)
                  </option>
                  <option value="Acrylic and gold dust on canvas">
                    Acrylic &amp; gold dust on canvas (Sanctum)
                  </option>
                  <option value="Silver foil on indigo dyed cloth">
                    Silver foil on indigo cloth (Sharad Purnima)
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-dimensions" className="block text-xs font-medium text-slate-700">
                  Dimensions (in / ft)
                </label>
                <input
                  id="custom-dimensions"
                  type="text"
                  {...register('dimensions')}
                  placeholder="e.g. 36 x 48 inches"
                  className={`${inputClass} border-slate-200`}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-budget" className="block text-xs font-medium text-slate-700">
                  Estimated Budget (INR)
                </label>
                <input
                  id="custom-budget"
                  type="text"
                  {...register('budget')}
                  placeholder="e.g. ₹25,000 to ₹40,000"
                  className={`${inputClass} border-slate-200`}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="custom-reference" className="block text-xs font-medium text-slate-700">
                  Reference Image URL (Optional)
                </label>
                <input
                  id="custom-reference"
                  type="url"
                  {...register('referenceImageUrl')}
                  placeholder="https://..."
                  className={`${inputClass} border-slate-200`}
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label htmlFor="custom-description" className="block text-xs font-medium text-slate-700">
                  Description <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id="custom-description"
                  rows={4}
                  required
                  aria-required="true"
                  {...register('description')}
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={errors.description ? 'custom-description-error' : undefined}
                  placeholder="Describe deity form, colors, background elements, and framing preference..."
                  className={`w-full px-3.5 py-2 text-sm bg-white border rounded-md focus:border-blue-600 focus-ring text-slate-900 ${
                    errors.description ? 'border-red-600' : 'border-slate-200'
                  }`}
                />
                {errors.description && (
                  <p id="custom-description-error" className="text-xs text-red-600">
                    {errors.description.message}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-primary text-sm min-h-[44px] px-6 flex items-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{isSubmitting ? 'Submitting...' : 'Send Request'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function CustomOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center text-xs text-slate-500">
          Loading custom order form...
        </div>
      }
    >
      <CustomOrderFormContent />
    </Suspense>
  );
}

'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { contactSchema } from '@/lib/validators';
import { PATHS } from '@/lib/paths';
import { MessageSquare, CheckCircle2, AlertCircle } from 'lucide-react';
import { z } from 'zod';

type ContactFormData = z.infer<typeof contactSchema>;

export function ContactForm({ businessName = 'KC Art Works' }: { businessName?: string }) {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
  });

  const onSubmit = async (data: ContactFormData) => {
    setServerError(null);
    try {
      const res = await fetch(PATHS.api.contact, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const resData = await res.json();
      if (!res.ok) {
        throw new Error(resData.error || 'Failed to submit message');
      }

      setSubmitted(true);
      reset();
    } catch (err: unknown) {
      setServerError(err instanceof Error ? err.message : 'Failed to send message');
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 py-2 text-sm bg-[#FFFDF8] border rounded-md focus:border-[#9E7205] focus-ring text-[#231C10] transition-colors';

  return (
    <div className="p-6 sm:p-8 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-6">
      <div className="space-y-1 border-b border-[#DEC99C] pb-4">
        <h2 className="text-xl font-semibold text-[#231C10]">
          Send a Message
        </h2>
        <p className="text-xs sm:text-sm text-[#4A3E2D]">
          Fill in your details and we will reply within 24 hours.
        </p>
      </div>

      {submitted ? (
        <div
          role="status"
          aria-live="polite"
          className="p-6 bg-emerald-50 border border-emerald-200 rounded-md space-y-3 text-center"
        >
          <CheckCircle2 className="w-9 h-9 text-emerald-700 mx-auto" aria-hidden="true" />
          <h3 className="text-base font-semibold text-[#231C10]">
            Message Sent
          </h3>
          <p className="text-xs sm:text-sm text-[#4A3E2D] max-w-sm mx-auto">
            Thank you for contacting {businessName}. Our team will respond shortly.
          </p>
          <button
            type="button"
            onClick={() => setSubmitted(false)}
            className="btn-secondary text-xs min-h-[44px] px-5 mt-2"
          >
            Send Another Message
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div
              role="alert"
              className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="contact-name" className="block text-xs font-medium text-[#4A3E2D]">
              Your Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="contact-name"
              type="text"
              autoComplete="name"
              {...register('name')}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? 'contact-name-error' : undefined}
              className={`${inputClass} ${errors.name ? 'border-red-600' : 'border-[#DEC99C]'}`}
              placeholder="Full name"
            />
            {errors.name && (
              <p id="contact-name-error" className="text-xs text-red-600">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="contact-email" className="block text-xs font-medium text-[#4A3E2D]">
                Email Address <span aria-hidden="true">*</span>
              </label>
              <input
                id="contact-email"
                type="email"
                autoComplete="email"
                spellCheck={false}
                {...register('email')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'contact-email-error' : undefined}
                className={`${inputClass} ${errors.email ? 'border-red-600' : 'border-[#DEC99C]'}`}
                placeholder="email@example.com"
              />
              {errors.email && (
                <p id="contact-email-error" className="text-xs text-red-600">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="contact-phone" className="block text-xs font-medium text-[#4A3E2D]">
                Phone (Optional)
              </label>
              <input
                id="contact-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                {...register('phone')}
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
                className={`${inputClass} ${errors.phone ? 'border-red-600' : 'border-[#DEC99C]'}`}
                placeholder="10-digit number"
              />
              {errors.phone && (
                <p id="contact-phone-error" className="text-xs text-red-600">
                  {errors.phone.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-subject" className="block text-xs font-medium text-[#4A3E2D]">
              Subject <span aria-hidden="true">*</span>
            </label>
            <input
              id="contact-subject"
              type="text"
              {...register('subject')}
              aria-invalid={Boolean(errors.subject)}
              aria-describedby={errors.subject ? 'contact-subject-error' : undefined}
              className={`${inputClass} ${errors.subject ? 'border-red-600' : 'border-[#DEC99C]'}`}
              placeholder="e.g. Question about Kamal Talai Pichwai"
            />
            {errors.subject && (
              <p id="contact-subject-error" className="text-xs text-red-600">
                {errors.subject.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="contact-message" className="block text-xs font-medium text-[#4A3E2D]">
              Your Message <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="contact-message"
              rows={4}
              {...register('message')}
              aria-invalid={Boolean(errors.message)}
              aria-describedby={errors.message ? 'contact-message-error' : undefined}
              className={`w-full px-3.5 py-2 text-sm bg-[#FFFDF8] border rounded-md focus:border-[#9E7205] focus-ring text-[#231C10] ${
                errors.message ? 'border-red-600' : 'border-[#DEC99C]'
              }`}
              placeholder="Share details about the painting, dimensions, or your question..."
            />
            {errors.message && (
              <p id="contact-message-error" className="text-xs text-red-600">
                {errors.message.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full btn-primary text-sm min-h-[48px] py-3 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>{isSubmitting ? 'Sending...' : 'Send Message'}</span>
          </button>
        </form>
      )}
    </div>
  );
}

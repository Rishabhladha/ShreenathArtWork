'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { customOrderSchema } from '@/lib/validators';
import { CheckCircle2, AlertCircle, Sparkles, Send, ShieldCheck, Palette, Ruler } from 'lucide-react';
import { z } from 'zod';

type CustomOrderFormData = z.infer<typeof customOrderSchema>;

export default function CustomOrderPage() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomOrderFormData>({
    resolver: zodResolver(customOrderSchema),
  });

  const onSubmit = async (data: CustomOrderFormData) => {
    setServerError(null);
    try {
      const res = await fetch('/api/custom-order', {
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

  return (
    <div className="bg-[#FBF8F3] min-h-screen py-12 sm:py-16 text-[#1A1613]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="border-b border-[#D9CDB8] pb-6 space-y-2">
          <span className="text-xs uppercase tracking-widest text-[#B58A3C] font-mono font-medium block">
            Bespoke Temple Atelier
          </span>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1A1613]">
            Commission a Bespoke Artwork
          </h1>
          <p className="text-sm text-[#5C554C] leading-relaxed max-w-2xl">
            Commission a made-to-order Pichwai or sanctum portrait crafted to your exact specifications: custom sanctum dimensions, specific festival themes (Annakut, Kamal Talai, Sharad Purnima), or genuine 24K gold foil detailing.
          </p>
        </div>

        {/* 3-Step Atelier Process Strip */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 p-6 bg-white border border-[#D9CDB8] rounded-md text-xs text-[#5C554C] shadow-xs">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#B58A3C] font-semibold font-mono">
              <Palette className="w-4 h-4" />
              <span>1. Curatorial Consultation</span>
            </div>
            <p>Our haveli curators review your theme, deities, temple space, and mineral pigment preferences.</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#B58A3C] font-semibold font-mono">
              <Ruler className="w-4 h-4" />
              <span>2. Proportion & Sketch</span>
            </div>
            <p>The layout and traditional iconography are drafted on khadi cotton or handmade wasli for your approval.</p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[#B58A3C] font-semibold font-mono">
              <ShieldCheck className="w-4 h-4" />
              <span>3. Hand Painting & Framing</span>
            </div>
            <p>Rendered with natural stone pigments and 24K gold foil, custom framed in teak wood with transit insurance.</p>
          </div>
        </div>

        <div className="p-6 sm:p-8 bg-white border border-[#D9CDB8] rounded-md shadow-xs space-y-6">
          {submitted ? (
            <div className="p-8 bg-[#4F6B57]/10 border border-[#4F6B57] rounded-sm text-center space-y-3">
              <CheckCircle2 className="w-12 h-12 text-[#4F6B57] mx-auto" />
              <h2 className="font-serif text-2xl font-semibold text-[#1A1613]">
                Commission Request Submitted
              </h2>
              <p className="text-xs text-[#5C554C] max-w-md mx-auto leading-relaxed">
                Thank you for sharing your devotional artwork requirements. Our master ustads will review your dimensions and iconography and connect with you via WhatsApp or phone within 24 hours.
              </p>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="btn-secondary text-xs py-2 px-5 mt-2"
              >
                Submit Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <h2 className="font-serif text-xl font-semibold text-[#1A1613]">
                Commission Details & Collector Specifications
              </h2>

              {serverError && (
                <div className="p-3 bg-[#A63A2B]/10 border border-[#A63A2B] rounded-xs text-xs text-[#A63A2B] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Full Name *</label>
                  <input
                    type="text"
                    {...register('name')}
                    placeholder="Collector Name"
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  />
                  {errors.name && (
                    <p className="text-[11px] text-[#A63A2B]">{errors.name.message}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Mobile Phone (WhatsApp enabled) *</label>
                  <input
                    type="tel"
                    {...register('phone')}
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613] font-mono"
                    placeholder="10-digit number"
                  />
                  {errors.phone && (
                    <p className="text-[11px] text-[#A63A2B]">{errors.phone.message}</p>
                  )}
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Email Address *</label>
                  <input
                    type="email"
                    {...register('email')}
                    placeholder="collector@example.com"
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  />
                  {errors.email && (
                    <p className="text-[11px] text-[#A63A2B]">{errors.email.message}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Preferred Medium</label>
                  <select
                    {...register('medium')}
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  >
                    <option value="Natural stone and vegetable pigments on cotton cloth">
                      Natural stone pigments on cotton cloth (Traditional Pichwai)
                    </option>
                    <option value="Stone pigment and pure gold foil on wasli paper">
                      Stone pigment and 24K gold foil on wasli paper (Miniature)
                    </option>
                    <option value="Acrylic and gold dust on canvas">
                      Acrylic and gold dust on canvas (Contemporary Sanctum)
                    </option>
                    <option value="Silver foil on indigo dyed cloth">
                      Silver foil on indigo dyed cloth (Sharad Purnima)
                    </option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Required Dimensions (inches or feet)</label>
                  <input
                    type="text"
                    {...register('dimensions')}
                    placeholder="e.g. 36 x 48 inches (Temple altar size)"
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Estimated Budget Range (INR)</label>
                  <input
                    type="text"
                    {...register('budget')}
                    placeholder="e.g. ₹25,000 to ₹50,000"
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">Reference Image Link (Optional)</label>
                  <input
                    type="url"
                    {...register('referenceImageUrl')}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  />
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-medium text-[#1A1613]">
                    Iconography & Composition Description *
                  </label>
                  <textarea
                    rows={4}
                    {...register('description')}
                    placeholder="Please describe the deity form (Shreenathji, Yamunaji, Mahaprabhuji), shringaar colors, motifs (Kamal Talai lotus pond, holy cows, kadamba branches), and framing preference..."
                    className="w-full px-3 py-2 text-xs bg-[#FBF8F3] border border-[#D9CDB8] rounded-xs focus-ring text-[#1A1613]"
                  />
                  {errors.description && (
                    <p className="text-[11px] text-[#A63A2B]">{errors.description.message}</p>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary text-xs py-3 px-8 flex items-center gap-2 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? 'Transmitting to Curators...' : 'Submit Commission Request'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

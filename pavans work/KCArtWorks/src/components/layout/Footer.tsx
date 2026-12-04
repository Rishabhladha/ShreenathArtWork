'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, Clock, ArrowRight, CheckCircle2, ExternalLink } from 'lucide-react';
import { PATHS } from '@/lib/paths';

export interface FooterSiteSettings {
  businessName?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  openingHours?: string | null;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
}

function getSafeHttpUrl(raw?: string | null): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function getWhatsAppHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return 'https://wa.me/919079901405';
  if (digits.length === 10) return `https://wa.me/91${digits}`;
  return `https://wa.me/${digits}`;
}

export function Footer({ siteSettings }: { siteSettings?: FooterSiteSettings | null } = {}) {
  const businessName = siteSettings?.businessName?.trim() || 'KC Art Works';
  const galleryAddress =
    siteSettings?.address?.trim() || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301';
  const galleryPhone = siteSettings?.phone?.trim() || '9079901405';
  const galleryEmail = siteSettings?.email?.trim() || 'kcartworks@gmail.com';
  const openingHours =
    siteSettings?.openingHours?.trim() || 'Monday to Sunday: 9:00 AM to 8:30 PM';
  const instagramHref = getSafeHttpUrl(siteSettings?.instagramUrl);
  const facebookHref = getSafeHttpUrl(siteSettings?.facebookUrl);

  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;

    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch(PATHS.api.newsletter, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to subscribe');
      }

      setStatus('success');
      setEmail('');
    } catch (err: unknown) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Please check your email and try again');
    }
  };

  return (
    <footer className="bg-slate-50 text-slate-900 border-t border-slate-200 mt-auto pb-24 lg:pb-0 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8">
          {/* Gallery Info */}
          <div className="lg:col-span-4 space-y-3">
            <span className="block text-lg font-semibold text-slate-900">
              {businessName}
            </span>
            <div className="space-y-2 text-xs text-slate-600">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span className="lining-nums tabular-nums">{galleryAddress}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <a
                  href={getWhatsAppHref(galleryPhone)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-blue-600 transition-colors py-0.5 focus-ring rounded-sm lining-nums tabular-nums"
                >
                  {galleryPhone}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${galleryEmail}`}
                  className="hover:text-blue-600 transition-colors py-0.5 focus-ring rounded-sm"
                >
                  {galleryEmail}
                </a>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
                <span className="lining-nums tabular-nums">{openingHours}</span>
              </div>
              {(instagramHref || facebookHref) && (
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  {instagramHref && (
                    <a
                      href={instagramHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors py-1 focus-ring rounded-sm"
                    >
                      <span>Instagram</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {facebookHref && (
                    <a
                      href={facebookHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 hover:text-blue-600 transition-colors py-1 focus-ring rounded-sm"
                    >
                      <span>Facebook</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Collections */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Shop
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li>
                <Link href={PATHS.catalog()} className="hover:text-blue-600 transition-colors inline-block py-1">
                  All Paintings
                </Link>
              </li>
              <li>
                <Link href={PATHS.category('pichwai')} className="hover:text-blue-600 transition-colors inline-block py-1">
                  Pichwai Art
                </Link>
              </li>
              <li>
                <Link href={PATHS.category('shreenathji-portraits')} className="hover:text-blue-600 transition-colors inline-block py-1">
                  Sanctum Portraits
                </Link>
              </li>
              <li>
                <Link href={PATHS.category('festival-and-utsav')} className="hover:text-blue-600 transition-colors inline-block py-1">
                  Festival &amp; Utsav
                </Link>
              </li>
              <li>
                <Link href={PATHS.customOrder} className="hover:text-blue-600 transition-colors inline-block py-1">
                  Custom Order
                </Link>
              </li>
            </ul>
          </div>

          {/* Help & Policies */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Help
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-600">
              <li>
                <Link href={PATHS.account.orders} className="hover:text-blue-600 transition-colors inline-block py-1">
                  My Orders
                </Link>
              </li>
              <li>
                <Link href={PATHS.info.about} className="hover:text-blue-600 transition-colors inline-block py-1">
                  About Us
                </Link>
              </li>
              <li>
                <Link href={PATHS.info.faq} className="hover:text-blue-600 transition-colors inline-block py-1">
                  FAQ
                </Link>
              </li>
              <li>
                <Link href={PATHS.info.shippingReturns} className="hover:text-blue-600 transition-colors inline-block py-1">
                  Shipping &amp; Returns
                </Link>
              </li>
              <li>
                <Link href={PATHS.info.contact} className="hover:text-blue-600 transition-colors inline-block py-1">
                  Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Newsletter */}
          <div className="lg:col-span-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-slate-900">
              Updates
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Get notified when new paintings and seasonal collections arrive.
            </p>

            {status === 'success' ? (
              <div className="p-3 bg-white border border-emerald-200 text-xs text-emerald-700 flex items-center gap-2 rounded-md">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Subscribed. Thank you!</span>
              </div>
            ) : (
              <form onSubmit={handleNewsletterSubmit} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-md focus:border-blue-600 focus-ring text-slate-900 placeholder:text-slate-400 min-h-[44px]"
                  />
                  <button
                    type="submit"
                    disabled={status === 'loading'}
                    className="btn-primary px-4 py-2 text-xs min-h-[44px] min-w-[44px] shrink-0"
                    aria-label="Subscribe to updates"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                {status === 'error' && (
                  <p className="text-xs text-red-600">{errorMessage}</p>
                )}
              </form>
            )}
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 mt-8 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>
            © {new Date().getFullYear()} {businessName}. Nathdwara, Rajasthan.
          </p>
          <div className="flex items-center gap-5">
            <Link href={PATHS.info.privacy} className="hover:text-blue-600 transition-colors py-1">
              Privacy
            </Link>
            <Link href={PATHS.info.terms} className="hover:text-blue-600 transition-colors py-1">
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

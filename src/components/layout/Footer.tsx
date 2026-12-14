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

const WHATSAPP_CHAT_MESSAGE =
  "Hi! I'm interested in your artwork. Could you please assist me?";

function getWhatsAppHref(phone: string, message?: string): string {
  const digits = phone.replace(/\D/g, '');
  const number = !digits
    ? '919079901405'
    : digits.length === 10
      ? `91${digits}`
      : digits;
  const baseUrl = `https://wa.me/${number}`;
  return message ? `${baseUrl}?text=${encodeURIComponent(message)}` : baseUrl;
}

export function Footer({ siteSettings }: { siteSettings?: FooterSiteSettings | null } = {}) {
  const businessName = siteSettings?.businessName?.trim() || 'KC Art';
  const galleryAddress =
    siteSettings?.address?.trim() || 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301';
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
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <a
                  href={getWhatsAppHref(galleryPhone, WHATSAPP_CHAT_MESSAGE)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-800 font-medium transition-colors py-1 focus-ring rounded-sm"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.77 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.14-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.2-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.59.82 2.02.89 2.17.07.15.12.32.02.52-.1.2-.15.32-.29.49-.14.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.26 1.64 2.04 1.13 1.01 2.08 1.32 2.38 1.47.3.15.47.12.64-.08.17-.2.74-.86.94-1.16.2-.29.4-.24.67-.14.27.1 1.72.81 2.01.96.3.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
                  </svg>
                  <span>WhatsApp</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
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
                    aria-label="Email address for newsletter"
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

import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/settings';
import { ContactForm } from '@/components/shop/ContactForm';
import { Phone, Mail, MapPin, Clock, ExternalLink } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us',
  description:
    'Contact KC Art in Nathdwara for inquiries regarding hand-painted Pichwai artworks, frame customizations, and gallery visits.',
};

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

function getTelHref(phone: string): string {
  const sanitized = phone.replace(/[^+\d]/g, '');
  return `tel:${/\d/.test(sanitized) ? sanitized : '9079901405'}`;
}

export default async function ContactPage() {
  const settings = await getSiteSettings();

  const businessName = settings?.businessName?.trim() || 'KC Art';
  const address =
    settings?.address?.trim() || 'Lal Bazar, Lakhotiya wali gali, Nathdwara, Rajasthan 313301, India';
  const phone = settings?.phone?.trim() || '9079901405';
  const email = settings?.email?.trim() || 'kcartworks@gmail.com';
  const openingHours =
    settings?.openingHours?.trim() || 'Monday to Sunday: 9:00 AM to 8:30 PM';
  const instagramHref = getSafeHttpUrl(settings?.instagramUrl);
  const facebookHref = getSafeHttpUrl(settings?.facebookUrl);
  const whatsappHref = getWhatsAppHref(phone);
  const telHref = getTelHref(phone);
  const mapsHref = `https://maps.google.com/?q=${encodeURIComponent(address)}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-2">
        <h1 className="text-2xl sm:text-4xl font-bold text-slate-900">
          Contact Us
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
          Reach out for questions about paintings, frame customizations, shipping, or gallery visits.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
        <div className="space-y-6">
          <div className="p-6 sm:p-8 bg-white border border-slate-200 rounded-lg space-y-6">
            <h2 className="text-xl font-semibold text-slate-900 border-b border-slate-200 pb-3">
              {businessName}
            </h2>

            <div className="space-y-4 text-xs sm:text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Location</p>
                  <p className="mt-0.5 lining-nums tabular-nums">{address}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Phone &amp; WhatsApp</p>
                  <p className="mt-0.5">
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 font-semibold hover:underline lining-nums tabular-nums"
                    >
                      {phone}
                    </a>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Email</p>
                  <p className="mt-0.5">
                    <a
                      href={`mailto:${email}`}
                      className="text-blue-600 hover:underline"
                    >
                      {email}
                    </a>
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-slate-900">Hours</p>
                  <p className="mt-0.5 lining-nums tabular-nums">{openingHours}</p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <a
                href={telHref}
                className="btn-primary text-xs min-h-[44px] px-5"
              >
                Call Gallery
              </a>
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary text-xs min-h-[44px] px-5 inline-flex items-center gap-2"
              >
                <MapPin className="w-4 h-4 text-blue-600" aria-hidden="true" />
                <span>Open in Google Maps</span>
              </a>
            </div>

            {(instagramHref || facebookHref) && (
              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-4 text-xs">
                <span className="font-semibold text-slate-900">Social:</span>
                {instagramHref && (
                  <a
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline focus-ring rounded-sm py-1"
                  >
                    <span>Instagram</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
                {facebookHref && (
                  <a
                    href={facebookHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 hover:underline focus-ring rounded-sm py-1"
                  >
                    <span>Facebook</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <ContactForm businessName={businessName} />
      </div>
    </div>
  );
}

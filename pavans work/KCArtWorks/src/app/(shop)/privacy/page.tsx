import React from 'react';
import Link from 'next/link';
import { getSiteSettings } from '@/lib/settings';
import { PATHS } from '@/lib/paths';

export const revalidate = 300;

export const metadata = {
  title: 'Privacy Policy',
  description:
    'Our privacy policy drafted in compliance with the Digital Personal Data Protection Act 2023 (DPDP Act).',
};

function getPolicyParagraphs(text?: string | null): string[] {
  const trimmed = text?.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default async function PrivacyPolicyPage() {
  const settings = await getSiteSettings();

  const businessName = settings?.businessName?.trim() || 'KC Art Works';
  const address =
    settings?.address?.trim() || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301, India';
  const phone = settings?.phone?.trim() || '9079901405';
  const email = settings?.email?.trim() || 'kcartworks@gmail.com';
  const policyParagraphs = getPolicyParagraphs(settings?.policyPrivacy);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-[#DEC99C] pb-5 space-y-2">
        <h1 className="text-2xl sm:text-4xl font-bold text-[#231C10]">
          Privacy Policy
        </h1>
        <p className="text-xs text-[#7A694F]">
          Last revised: November 2026. Drafted in compliance with the Digital Personal Data Protection Act 2023 (DPDP Act, India).
        </p>
      </div>

      <div className="space-y-5 text-xs sm:text-sm text-[#4A3E2D] leading-relaxed">
        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            1. Overview and Scope
          </h2>
          <p>
            {businessName} (&quot;we&quot;, &quot;our&quot;, or &quot;gallery&quot;), operating from Nathdwara, Rajasthan, values the privacy of every art collector and visitor. This policy explains how we collect, store, and process personal data when you browse our website, acquire paintings, or submit commission requests.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            2. Personal Data We Collect
          </h2>
          <p>We collect only data necessary to fulfill your orders and deliver artworks:</p>
          <ul className="list-disc list-inside space-y-1.5 pl-2">
            <li>
              <strong className="text-[#231C10]">Identity and Contact Data:</strong> Name, email address, mobile phone number.
            </li>
            <li>
              <strong className="text-[#231C10]">Delivery Information:</strong> Physical delivery address in India, state, city, landmark, PIN code.
            </li>
            <li>
              <strong className="text-[#231C10]">Transaction History:</strong> Artwork purchased, size, framing selection, order number, and payment status.
            </li>
            <li>
              <strong className="text-[#231C10]">Communication Records:</strong> Messages submitted via contact or custom commission inquiry forms.
            </li>
          </ul>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            3. Payment Processing Security
          </h2>
          <p>
            Online transactions are processed securely through payment gateway infrastructure (Razorpay). {businessName} does not store or process your complete credit card numbers, debit card numbers, UPI MPIN, or netbanking passwords. All payment authorization occurs on PCI-DSS certified gateway environments.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            4. Cookies and Session State
          </h2>
          <p>
            We use only essential functional cookies required to maintain your active shopping cart, remember your session when logged in, and secure checkout forms against CSRF attacks. We do not use third-party behavioral advertising cookies.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            5. Your Rights Under the DPDP Act 2023
          </h2>
          <p>
            In accordance with the Digital Personal Data Protection Act 2023, you have the following rights regarding your personal data:
          </p>
          <ul className="list-disc list-inside space-y-1.5 pl-2">
            <li>
              <strong className="text-[#231C10]">Right to Access:</strong> You may request a summary of the personal data we hold about you.
            </li>
            <li>
              <strong className="text-[#231C10]">Right to Correction and Erasure:</strong> You may request correction of inaccurate address details or deletion of your customer account.
            </li>
            <li>
              <strong className="text-[#231C10]">Right of Grievance Redressal:</strong> You have the right to register concerns with our designated Grievance Officer.
            </li>
          </ul>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            6. Data Retention
          </h2>
          <p>
            We retain invoice and order transaction records as required by Indian taxation and GST regulations. Marketing dispatch subscriptions can be opted out at any time upon request.
          </p>
        </section>

        {policyParagraphs.length > 0 && (
          <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
            <h2 className="text-lg font-semibold text-[#231C10]">
              Gallery Privacy Notice
            </h2>
            {policyParagraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </section>
        )}

        <section className="space-y-3 p-6 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg">
          <h2 className="text-lg font-semibold text-[#231C10]">
            7. Grievance Officer Contact
          </h2>
          <p>
            For any queries, requests for data correction, or privacy grievances, please contact our Grievance Officer:
          </p>
          <div className="mt-2 text-xs sm:text-sm space-y-1 text-[#231C10]">
            <p><strong>Designation:</strong> Grievance Officer, {businessName}</p>
            <p className="lining-nums tabular-nums"><strong>Address:</strong> {address}</p>
            <p className="lining-nums tabular-nums"><strong>Phone / WhatsApp:</strong> {phone}</p>
            <p><strong>Email:</strong> {email}</p>
          </div>
          <div className="pt-2">
            <Link href={PATHS.info.contact} className="btn-secondary text-xs min-h-[44px] px-5">
              Contact Grievance Desk
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

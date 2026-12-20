import React from 'react';
import Link from 'next/link';
import { getSiteSettings } from '@/lib/settings';
import { PATHS } from '@/lib/paths';
import { FaqAccordion, type FaqItem } from '@/components/shop/FaqAccordion';
import { MessageCircle } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Answers to common questions regarding our authentic Nathdwara paintings, framing choices, shipping transit, and commissions.',
};

const FAQS: FaqItem[] = [
  {
    question: 'Are these authentic hand painted artworks from Nathdwara?',
    answer:
      'Yes. Every original painting is created in our Nathdwara workshop by traditional lineage artists. We use authentic stone pigments, pure gold and silver leaf, and handspun cotton or wasli paper. We also offer fine art archival canvas prints of select historical masterworks.',
  },
  {
    question: 'How are framed paintings packaged to prevent transit damage?',
    answer:
      'We pack each framed painting with archival moisture barriers, thick edge corner guards, heavy shock-absorbing bubble wrap, and an exterior reinforced wooden crate. Our parcels are fully insured for transit across India.',
  },
  {
    question: 'What if a painting arrives damaged?',
    answer:
      'In the rare event of transit damage, notify us within 48 hours of delivery with photos of the package and artwork. We will arrange an immediate replacement or full refund without delay.',
  },
  {
    question: 'What wood is used for the framing?',
    answer:
      'We use naturally seasoned Indian teak wood and rosewood finish frames. Our frames include protective acrylic glass (lighter and safer for courier transit than standard plate glass), archival mount boards, and sealed backboards to protect against humidity.',
  },
  {
    question: 'Can I order a custom size or festival theme?',
    answer:
      'Yes. We regularly create made-to-order commissions for home altars, sanctums, and living spaces. You can submit your desired dimensions and festival themes via our Custom Order page.',
  },
  {
    question: 'What payment methods do you accept?',
    answer:
      'We support online payments via UPI (Google Pay, PhonePe, Paytm, BHIM), Credit and Debit Cards (Visa, Mastercard, RuPay), and Netbanking through Razorpay. Cash on Delivery (COD) is also available across serviceable PIN codes in India.',
  },
  {
    question: 'How long does shipping take within India?',
    answer:
      'Ready-to-ship paintings are dispatched within 2 to 3 business days. Courier transit takes approximately 4 to 7 business days depending on your destination city. Custom commissioned paintings require 2 to 4 weeks for creation and drying.',
  },
];

export default async function FAQPage() {
  const settings = await getSiteSettings();

  const phone = settings?.phone?.trim() || '9079901405';
  const digits = phone.replace(/\D/g, '');
  const whatsappHref =
    digits.length === 10
      ? `https://wa.me/91${digits}`
      : digits
      ? `https://wa.me/${digits}`
      : 'https://wa.me/919079901405';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl sm:text-4xl font-bold text-slate-900">
          Frequently Asked Questions
        </h1>
      </div>

      <FaqAccordion items={FAQS} />

      <div className="p-6 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Still have questions?
        </h2>
        <p className="text-sm text-slate-600">
          Contact our team in Nathdwara for help with sizing, framing, or orders.
        </p>
        <div className="pt-1 flex flex-wrap gap-3">
          <Link href={PATHS.info.contact} className="btn-primary text-xs min-h-[44px] px-5">
            Contact Us
          </Link>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary text-xs min-h-[44px] px-5 inline-flex items-center gap-2"
          >
            <MessageCircle className="w-4 h-4 text-emerald-700" aria-hidden="true" />
            <span className="lining-nums tabular-nums">WhatsApp {phone}</span>
          </a>
        </div>
      </div>
    </div>
  );
}

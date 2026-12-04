import React from 'react';
import Link from 'next/link';
import { getSiteSettings } from '@/lib/settings';
import { PATHS } from '@/lib/paths';

export const revalidate = 300;

export const metadata = {
  title: 'Terms and Conditions',
  description:
    'Terms and conditions governing purchases, framing, intellectual property, and orders from KC Art Works, Nathdwara.',
};

function getPolicyParagraphs(text?: string | null): string[] {
  const trimmed = text?.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default async function TermsPage() {
  const settings = await getSiteSettings();

  const businessName = settings?.businessName?.trim() || 'KC Art Works';
  const address =
    settings?.address?.trim() || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301';
  const phone = settings?.phone?.trim() || '9079901405';
  const email = settings?.email?.trim() || 'kcartworks@gmail.com';
  const codEnabled = settings?.codEnabled ?? true;
  const policyParagraphs = getPolicyParagraphs(settings?.policyTerms);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-[#DEC99C] pb-5 space-y-2">
        <h1 className="text-2xl sm:text-4xl font-bold text-[#231C10]">
          Terms and Conditions
        </h1>
        <p className="text-xs text-[#7A694F]">
          Governing law: Republic of India. Exclusive legal jurisdiction: Nathdwara, Rajasthan.
        </p>
      </div>

      <div className="space-y-5 text-xs sm:text-sm text-[#4A3E2D] leading-relaxed">
        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            1. Agreement and Identity
          </h2>
          <p>
            These Terms and Conditions govern all orders, purchases, and communications made with {businessName} (&quot;we&quot;, &quot;us&quot;, &quot;gallery&quot;), located at {address}. By placing an order, you agree to these terms in full.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            2. Orders, Authenticity and Handcrafted Nature
          </h2>
          <p>
            All original Pichwai paintings and devotional portraits sold through our catalog are handcrafted works of traditional art. Because our artisans use natural minerals, vegetable pigments, and pure gold foil, slight variations in color intensity, gold sheen, and line work are inherent to traditional manual painting and do not constitute defects.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            3. Pricing and GST
          </h2>
          <p>
            All prices are stated in Indian Rupees (INR) and are inclusive of applicable goods and services tax (GST). Shipping charges are clearly detailed at checkout. We reserve the right to correct typographical pricing errors before order fulfillment.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            4. Payment and Order Acceptance
          </h2>
          <p>
            {codEnabled
              ? 'Orders placed via Razorpay online payment are confirmed once payment authorization is verified by our servers. Cash on Delivery (COD) orders are confirmed via telephone or WhatsApp verification prior to wooden crate dispatch.'
              : 'All orders are processed via prepaid Razorpay online payment (UPI, cards, and netbanking) and are confirmed once payment authorization is verified by our servers. Cash on Delivery (COD) is currently unavailable.'}
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            5. Intellectual Property
          </h2>
          <p>
            The physical artwork purchased becomes the property of the collector. All copyright, reproduction rights, and intellectual property rights in the artwork compositions, photographs, and website content remain with {businessName} and the respective master artists. No painting may be mechanically reproduced or commercially redistributed without written authorization.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            6. Limitation of Liability
          </h2>
          <p>
            In all circumstances, our maximum aggregate liability arising from any order, whether in contract, tort, or warranty, shall not exceed the actual purchase price paid by the customer for that order.
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            7. Governing Law and Jurisdiction
          </h2>
          <p>
            These terms are governed by the laws of India. Any legal dispute, claim, or proceeding arising under or in connection with these terms shall be subject to the exclusive jurisdiction of the competent courts in Nathdwara, Rajasthan.
          </p>
        </section>

        {policyParagraphs.length > 0 && (
          <section className="p-6 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg space-y-2.5">
            <h2 className="text-lg font-semibold text-[#231C10]">
              Gallery Policy Notice
            </h2>
            {policyParagraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </section>
        )}

        <section className="p-6 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg space-y-2">
          <h2 className="text-base font-semibold text-[#231C10]">
            Support Contact
          </h2>
          <p className="lining-nums tabular-nums">
            For questions regarding these terms or an order, contact {businessName} at{' '}
            <a href={`mailto:${email}`} className="text-[#8C6205] underline hover:text-[#7D5903]">
              {email}
            </a>{' '}
            or call/WhatsApp{' '}
            <span className="font-semibold text-[#231C10]">{phone}</span>.
          </p>
        </section>

        <div className="pt-2 flex flex-wrap gap-3">
          <Link href={PATHS.info.shippingReturns} className="btn-secondary text-xs min-h-[44px] px-5">
            Shipping &amp; Returns
          </Link>
          <Link href={PATHS.info.privacy} className="btn-secondary text-xs min-h-[44px] px-5">
            Privacy Policy
          </Link>
        </div>
      </div>
    </div>
  );
}

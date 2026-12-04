import React from 'react';
import Link from 'next/link';
import { getSiteSettings } from '@/lib/settings';
import { formatPrice } from '@/lib/money';
import { PATHS } from '@/lib/paths';

export const revalidate = 300;

export const metadata = {
  title: 'Shipping and Safe Packaging Policy',
  description:
    'Information regarding our domestic transit across India, wooden crate packaging, and damage replacement policy.',
};

function getPolicyParagraphs(text?: string | null): string[] {
  const trimmed = text?.trim();
  if (!trimmed) return [];
  return trimmed
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export default async function ShippingReturnsPage() {
  const settings = await getSiteSettings();

  const businessName = settings?.businessName?.trim() || 'KC Art Works';
  const phone = settings?.phone?.trim() || '9079901405';
  const email = settings?.email?.trim() || 'kcartworks@gmail.com';
  const freeShippingThreshold = settings?.freeShippingThreshold ?? 500000;
  const standardShippingCharge = settings?.standardShippingCharge ?? 25000;
  const codEnabled = settings?.codEnabled ?? true;
  const hasFreeThreshold = freeShippingThreshold > 0;
  const hasStandardCharge = standardShippingCharge > 0;
  const policyParagraphs = getPolicyParagraphs(settings?.policyShipping);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-[#DEC99C] pb-5">
        <h1 className="text-2xl sm:text-4xl font-bold text-[#231C10]">
          Shipping and Returns
        </h1>
      </div>

      <div className="space-y-5 text-xs sm:text-sm text-[#4A3E2D] leading-relaxed">
        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            1. Domestic Shipping Coverage and Timelines
          </h2>
          <p>
            {businessName} delivers to all serviceable PIN codes throughout India.
          </p>
          <ul className="list-disc list-inside space-y-1.5 pl-2">
            <li>
              <strong className="text-[#231C10]">Ready to ship framed paintings:</strong> Dispatched within 2 to 3 business days from Nathdwara.
            </li>
            <li>
              <strong className="text-[#231C10]">Transit duration:</strong> Typically 4 to 7 business days depending on destination.
            </li>
            <li>
              <strong className="text-[#231C10]">Custom commissions:</strong> Execution takes 2 to 4 weeks, followed by standard transit.
            </li>
          </ul>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            2. Insured Wooden Crate Packaging
          </h2>
          <p>
            Every framed parcel goes through multi-stage protection:
          </p>
          <ol className="list-decimal list-inside space-y-1.5 pl-2">
            <li>Acid-free tissue paper covering the paint and gold foil.</li>
            <li>Moisture barrier polyethylene wrap.</li>
            <li>High-density corner protectors and multi-layer cushioning.</li>
            <li>Timber-reinforced wooden crate labeled for fragile handling.</li>
          </ol>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            3. Shipping Charges
          </h2>
          {!hasStandardCharge || !hasFreeThreshold ? (
            <p>
              All orders qualify for{' '}
              <strong className="text-emerald-700">Free Insured Shipping</strong> anywhere in India.
            </p>
          ) : (
            <p className="lining-nums tabular-nums">
              Standard insured shipping is {formatPrice(standardShippingCharge)} per order. Orders of {formatPrice(freeShippingThreshold)} and above qualify for <strong className="text-emerald-700">Free Insured Shipping</strong> across India.
            </p>
          )}
          <p>
            {codEnabled
              ? 'Cash on Delivery (COD) is available on eligible orders alongside online UPI, card, and netbanking payments.'
              : 'Cash on Delivery (COD) is currently unavailable; orders are accepted via online payment (UPI, cards, netbanking).'}
          </p>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            4. Damaged Transit Replacement and Returns
          </h2>
          <p>
            Each parcel is fully insured. If your package or artwork arrives damaged:
          </p>
          <ul className="list-disc list-inside space-y-1.5 pl-2">
            <li className="lining-nums tabular-nums">
              Notify us within 48 hours via WhatsApp at {phone} or email at {email}.
            </li>
            <li>
              Provide clear photographs of the damaged packaging and artwork.
            </li>
            <li>
              We will arrange pickup and issue a prompt replacement or full refund.
            </li>
          </ul>
        </section>

        <section className="p-6 bg-[#FFFDF8] border border-[#DEC99C] rounded-lg space-y-2.5">
          <h2 className="text-lg font-semibold text-[#231C10]">
            5. Handcrafted Artwork Disclaimer
          </h2>
          <p>
            Since original paintings are hand-painted with natural stone pigments, subtle variations in brushwork and tone are natural characteristics of authentic manual work.
          </p>
        </section>

        {policyParagraphs.length > 0 && (
          <section className="p-6 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg space-y-2.5">
            <h2 className="text-lg font-semibold text-[#231C10]">
              Gallery Shipping Notice
            </h2>
            {policyParagraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </section>
        )}

        <div className="pt-2 flex flex-wrap gap-3">
          <Link href={PATHS.account.orders} className="btn-primary text-xs min-h-[44px] px-5">
            My Orders
          </Link>
          <Link href={PATHS.info.contact} className="btn-secondary text-xs min-h-[44px] px-5">
            Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
}

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { getSiteSettings } from '@/lib/settings';
import { PATHS } from '@/lib/paths';
import { MapPin, ArrowRight } from 'lucide-react';

export const revalidate = 300;

export const metadata = {
  title: 'Our Heritage and Process',
  description:
    'Learn about our traditional devotional art workshop in Nathdwara, the history of Pichwai paintings, and our natural stone pigments.',
};

const STUDIO_CRAFT = [
  {
    step: '01',
    title: 'Handspun Cotton & Wasli',
    detail:
      'Handspun cotton or layered wasli paper is starched with rice water and burnished smooth with agate stone.',
  },
  {
    step: '02',
    title: 'Natural Mineral Pigments',
    detail:
      'Lapis lazuli, malachite, and cinnabar are stone-ground and mixed with natural tree gum for lasting depth.',
  },
  {
    step: '03',
    title: '24K Gold Leaf & Hilkari',
    detail:
      'Ornaments and halos are highlighted with pure gold dust and foil, burnished by hand.',
  },
  {
    step: '04',
    title: 'Seasoned Teak Framing',
    detail:
      'Mounted with acid-free backing, protective acrylic, and seasoned Indian teak or rosewood frames.',
  },
];

export default async function AboutPage() {
  const settings = await getSiteSettings();

  const businessName = settings?.businessName?.trim() || 'KC Art Works';
  const address =
    settings?.address?.trim() || 'Opposite Temple Gate, Nathdwara, Rajasthan 313301';
  const phone = settings?.phone?.trim() || '9079901405';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center border-b border-[#DEC99C] pb-10">
        <div className="lg:col-span-7 space-y-4">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#8C6205]">
            Nathdwara Art Tradition
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#231C10] leading-tight">
            About {businessName}
          </h1>
          <p className="text-sm sm:text-base text-[#4A3E2D] leading-relaxed">
            Devotional art gallery and framing studio opposite the temple gates in Nathdwara, Rajasthan, preserving Pushtimarg Pichwai art for collectors worldwide.
          </p>
        </div>

        <figure className="lg:col-span-5">
          <div className="p-3 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg">
            <div className="relative aspect-[4/5] overflow-hidden bg-[#FFFDF8] rounded-md border border-[#DEC99C]">
              <Image
                src="/artworks/shreenathji-cleveland-pichwai.jpg"
                alt="Traditional hand painted Nathdwara Pichwai depicting Shreenathji in a lotus grove framed by devotional vignettes"
                fill
                priority={true}
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-cover object-center"
              />
            </div>
            <figcaption className="pt-2.5 px-1 text-xs text-[#7A694F] leading-snug">
              Classical Nathdwara Pichwai composition with natural mineral pigments on handspun cotton.
            </figcaption>
          </div>
        </figure>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-2xl font-bold text-[#231C10]">
            The Tradition of Pichwai
          </h2>
          <div className="space-y-4 text-sm text-[#4A3E2D] leading-relaxed">
            <p>
              The town of Nathdwara was established in the seventeenth century when the sacred deity of Shreenathji was brought from Mount Govardhan to Mewar. Along with the shrine came master craftsmen, sculptors, and painters whose devotional service was to create textile backdrops known as Pichwai (literally, &quot;that which hangs behind&quot;).
            </p>
            <p>
              Each seasonal composition reflects the liturgical calendar of the haveli, from monsoon peacocks and lotus ponds in Shravan to the silver full-moon festivities of Sharad Purnima and the abundance of Annakoot.
            </p>
            <p>
              For generations, families in Nathdwara have preserved this sacred art. {businessName} connects collectors directly with lineage artists using traditional techniques and archival materials.
            </p>
          </div>
        </div>

        <figure className="lg:col-span-5">
          <div className="bg-[#F5EFE0] p-3 border border-[#DEC99C] rounded-lg">
            <div className="relative aspect-[3/4] overflow-hidden bg-[#FFFDF8] rounded-md border border-[#DEC99C]">
              <Image
                src="/artworks/cleveland-shrinathji-kota.jpg"
                alt="Heritage Shreenathji sanctum painting on handmade cotton showcasing traditional Mewar-Nathdwara iconography"
                fill
                sizes="(max-width: 1024px) 100vw, 38vw"
                className="object-contain"
              />
            </div>
            <figcaption className="pt-2.5 text-xs text-[#7A694F] leading-snug">
              Archival study of traditional Mewar-Nathdwara sanctum iconography and fine pearlwork brushwork.
            </figcaption>
          </div>
        </figure>
      </section>

      <section className="space-y-6 pt-8 border-t border-[#DEC99C]">
        <div className="space-y-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#8C6205]">
            Studio Craft
          </span>
          <h2 className="text-2xl font-bold text-[#231C10]">
            Materials &amp; Process
          </h2>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {STUDIO_CRAFT.map((item) => (
            <li
              key={item.step}
              className="p-5 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg space-y-2"
            >
              <span className="font-mono text-xs font-bold text-[#8C6205] block lining-nums tabular-nums">
                {item.step}
              </span>
              <h3 className="text-base font-semibold text-[#231C10]">{item.title}</h3>
              <p className="text-xs text-[#4A3E2D] leading-relaxed">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="p-6 sm:p-8 bg-[#F5EFE0] border border-[#DEC99C] rounded-lg space-y-4">
        <h2 className="text-xl font-bold text-[#231C10]">
          Visit Our Workshop in Nathdwara
        </h2>
        <p className="text-sm text-[#4A3E2D] leading-relaxed">
          Visit our gallery space to view works in progress, inspect framing samples, and meet the artisans.
        </p>
        <div className="text-xs sm:text-sm text-[#231C10] space-y-1.5">
          <p className="flex items-center gap-2 lining-nums tabular-nums">
            <MapPin className="w-4 h-4 text-[#8C6205] shrink-0" aria-hidden="true" />
            <span>{address}</span>
          </p>
          <p className="text-[#4A3E2D] lining-nums tabular-nums">Phone / WhatsApp: +91 {phone}</p>
        </div>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link href={PATHS.info.contact} className="btn-primary text-xs min-h-[44px] px-5">
            <span>Contact Us</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
          <Link href={PATHS.customOrder} className="btn-secondary text-xs min-h-[44px] px-5">
            Request Custom Artwork
          </Link>
        </div>
      </section>
    </div>
  );
}

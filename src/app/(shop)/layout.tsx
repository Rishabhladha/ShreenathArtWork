import React from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { CartDrawer } from '@/components/layout/CartDrawer';
import { MobileBottomBar } from '@/components/layout/MobileBottomBar';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { AccountSync } from '@/components/layout/AccountSync';
import { getSiteSettings } from '@/lib/settings';

export default async function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <AccountSync />
      <AnnouncementBar
        text={settings?.announcementBarText ?? null}
        active={settings?.announcementBarActive ?? false}
      />
      <Header
        siteSettings={
          settings
            ? {
                businessName: settings.businessName,
              }
            : null
        }
      />
      <main id="main-content" className="flex-1 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] lg:pb-0 print:pb-0">
        {children}
      </main>
      <Footer
        siteSettings={
          settings
            ? {
                businessName: settings.businessName,
                address: settings.address,
                phone: settings.phone,
                email: settings.email,
                openingHours: settings.openingHours,
                instagramUrl: settings.instagramUrl,
                facebookUrl: settings.facebookUrl,
              }
            : null
        }
      />
      <MobileBottomBar />
      <CartDrawer initialStandardShippingCharge={settings?.standardShippingCharge ?? undefined} />
    </div>
  );
}

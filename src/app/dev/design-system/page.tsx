import React from 'react';
import { notFound } from 'next/navigation';
import { DesignSystemShowcase } from './showcase-client';

export const metadata = {
  title: 'Quiet Luxury Design System | Shreenath Art Work',
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  // Disabled in production
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return <DesignSystemShowcase />;
}

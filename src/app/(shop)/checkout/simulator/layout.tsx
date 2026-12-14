import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Payment Simulator',
  robots: {
    index: false,
    follow: false,
  },
};

export default function SimulatorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_SIMULATED_PAYMENTS !== 'true'
  ) {
    notFound();
  }

  return children;
}

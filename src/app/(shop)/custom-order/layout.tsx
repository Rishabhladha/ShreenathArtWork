import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Custom Commission Request',
  description:
    'Request a bespoke hand-painted Pichwai or Shreenathji artwork crafted to your preferred dimensions, medium, and framing in Nathdwara.',
};

export default function CustomOrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

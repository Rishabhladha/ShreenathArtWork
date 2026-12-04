import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || 'https://kcartworks.com'),
  title: {
    default: 'KC Art | Pichwai and Devotional Paintings from Nathdwara',
    template: '%s | KC Art',
  },
  description:
    'Hand painted and archival print devotional artworks of Shreenathji. Authentic Pichwai, sanctum portraits, and festival compositions handcrafted and framed in Nathdwara, Rajasthan.',
  keywords: [
    'Shreenathji paintings',
    'Pichwai art',
    'Nathdwara art gallery',
    'Devotional Hindu art',
    'Kamal Talai Pichwai',
    'Traditional Indian paintings',
  ],
  authors: [{ name: 'KC Art' }],
  creator: 'KC Art',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://kcartworks.com',
    siteName: 'KC Art',
    title: 'KC Art | Nathdwara Pichwai Gallery',
    description: 'Devotional paintings and framed artworks of Shreenathji directly from Nathdwara.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KC Art | Nathdwara Pichwai Gallery',
    description: 'Devotional paintings and framed artworks of Shreenathji directly from Nathdwara.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-white text-slate-900">
        {children}
      </body>
    </html>
  );
}

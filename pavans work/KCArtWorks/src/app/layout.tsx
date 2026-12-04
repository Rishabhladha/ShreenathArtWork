import type { Metadata } from 'next';
import { Cormorant_Garamond, Inter } from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  variable: '--font-serif',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const inter = Inter({
  variable: '--font-sans',
  subsets: ['latin'],
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL || 'https://kcartworks.com'),
  title: {
    default: 'KC Art Works | Pichwai and Devotional Paintings from Nathdwara',
    template: '%s | KC Art Works',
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
  authors: [{ name: 'KC Art Works' }],
  creator: 'KC Art Works',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    url: 'https://kcartworks.com',
    siteName: 'KC Art Works',
    title: 'KC Art Works | Nathdwara Pichwai Gallery',
    description: 'Devotional paintings and framed artworks of Shreenathji directly from Nathdwara.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KC Art Works | Nathdwara Pichwai Gallery',
    description: 'Devotional paintings and framed artworks of Shreenathji directly from Nathdwara.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable}`} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-[#FAF7EE] text-[#231C10]">
        {children}
      </body>
    </html>
  );
}

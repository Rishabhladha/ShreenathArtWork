import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'KC Art',
    short_name: 'KC Art',
    description: 'Original and print devotional paintings of Shreenathji from Nathdwara, Rajasthan.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FFFFFF',
    theme_color: '#2563EB',
    icons: [
      {
        src: '/icon',
        sizes: '32x32',
        type: 'image/png',
      },
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
      {
        src: '/pwa-icon/192',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/pwa-icon/512',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}

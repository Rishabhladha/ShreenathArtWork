import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'KC Art Works',
    short_name: 'KC Art Works',
    description: 'Original and print devotional paintings of Shreenathji from Nathdwara, Rajasthan.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF7EE',
    theme_color: '#B8860B',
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
    ],
  };
}

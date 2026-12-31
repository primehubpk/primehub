import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PrimeHubMall',
    short_name: 'PrimeHubMall',
    description: 'Choorian aur jewellery, poore Pakistan mein cash on delivery.',
    lang: 'ur-Latn',
    start_url: '/',
    display: 'standalone',
    background_color: '#2B0F2E',
    theme_color: '#2B0F2E',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}

import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/figtree/wght.css';
import '@fontsource/instrument-serif/latin-400.css';
import './globals.css';
import { SITE_URL } from '@/lib/site';

const DESCRIPTION = 'Glass, metal aur bachon ki choorian, jewellery aur bridal sets. Poore Pakistan mein cash on delivery, 5 cheezon par delivery free.';
const SOCIAL_IMAGE = 'https://images.primehubmall.com/products/1766930358870-fbc575bb0ca3.webp';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'PrimeHubMall: choorian aur jewellery online, cash on delivery', template: '%s | PrimeHubMall' },
  description: DESCRIPTION,
  applicationName: 'PrimeHubMall',
  verification: { other: { 'facebook-domain-verification': 'fvnxoqhor4zrphzqp0gfvnrfmb4n50' } },
  openGraph: { type: 'website', siteName: 'PrimeHubMall', description: DESCRIPTION, images: [{ url: SOCIAL_IMAGE, alt: 'PrimeHubMall choorian' }] },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
};

export const viewport: Viewport = { themeColor: '#FFF6F2', colorScheme: 'light', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ur-Latn-PK">
      <head><link rel="preconnect" href="https://images.primehubmall.com" /></head>
      <body>{children}</body>
    </html>
  );
}

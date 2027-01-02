/** Old addresses that are still in Google, ads, the Android app and customers' chats. */
const moved = [
  ['/new-arrivals', '/shop'],
  ['/category', '/shop'],
  ['/skills/:id', '/skills'],
  ['/checkout', '/cart'],
  ['/orders', '/track'],
  ['/weekly-deals', '/deals'],
  ['/deals/:rest+', '/deals'],
  ['/sale-mela', '/deals'],
  ['/shop/sale-mela', '/deals'],
  ['/primehubmall/:rest*', '/deals'],
  ['/account', '/track'],
  ['/login', '/'],
  ['/rewards', '/'],
  ['/reseller/:rest*', '/'],
  ['/vendor', '/'],
  ['/pasand', '/shop'],
  ['/download-images', '/shop'],
  ['/wholesale-video-hub', '/'],
  ['/category/wholesale', '/shop'],
  ['/category/jewellery-bangles', '/shop'],
  ['/category/watches', '/shop'],
  ['/category/ladies-handbags', '/shop'],
  ['/category/makeup', '/shop'],
];

/** @type {import('next').NextConfig} */
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The photos of prepared posts travel with the one route that puts them on the site.
  outputFileTracingIncludes: { '/api/admin/posts': ['./public/posts/**/*'] },
  // Names this version, so what it keeps from the database is never read by another one.
  env: { VERSION: process.env.VERCEL_GIT_COMMIT_SHA ?? 'local' },
  // A page may wait for a slow database while it is built.
  staticPageGenerationTimeout: 240,
  // One worker keeps the build gentle on the database.
  experimental: { cpus: 1 },
  async redirects() {
    // Temporary redirects: phones never remember them, so any page can come back later.
    return moved.map(([source, destination]) => ({ source, destination, permanent: false }));
  },
  async rewrites() {
    // Every page is made once in each language (app/[lang]). The address stays the same; the cookie
    // that the language button sets says which of them is sent. Files, the admin and the API have none.
    const source = '/:path((?!api/|admin|_next/|.*\\..*).*)';
    return {
      beforeFiles: [
        ...['en', 'ur'].map((lang) => ({ source, has: [{ type: 'cookie', key: 'lang', value: lang }], destination: `/${lang}/:path` })),
        { source, missing: ['en', 'ur'].map((value) => ({ type: 'cookie', key: 'lang', value })), destination: '/ro/:path' },
      ],
    };
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      { source: '/rod/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: '/:folder(icons|art)/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/visual-search/:path(lib|model)/:rest*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
      { source: '/.well-known/assetlinks.json', headers: [{ key: 'Content-Type', value: 'application/json' }] },
    ];
  },
};

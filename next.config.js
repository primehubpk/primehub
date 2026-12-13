// Allow the owner's actual LAN addresses for the private local preview only.
const { networkInterfaces } = require('node:os');
const path = require('node:path');
const localDevOrigins = ['localhost', '127.0.0.1', ...Object.values(networkInterfaces()).flat()
  .filter((entry) => entry && !entry.internal && entry.family === 'IPv4'
    && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address))
  .map((entry) => entry.address)];

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: localDevOrigins,
  reactStrictMode: true,
  compress: true,
  // Keep static-generation Supabase reads sequential on the Cloudflare build host.
  experimental: { cpus: 1 },
  transpilePackages: ['firebase-admin', 'jwks-rsa', 'jose'],
  webpack(config, { isServer }) {
    // Client components are server-rendered once by Next. The Firebase Web
    // Firestore Node adapter uses protobuf codegen that Workers cannot run, so
    // use the inert SSR facade in Worker server bundles only. Browser chunks
    // continue to use the real Firebase SDK.
    const cloudflareWorkerBuild = process.env.PH_CLOUDFLARE_WORKER === 'true'
      || process.env.PH_CLOUDFLARE_WORKER_PREVIEW === 'true';
    if (isServer && cloudflareWorkerBuild) {
      config.resolve.alias = {
        ...(config.resolve.alias || {}),
        'firebase-admin/firestore$': path.resolve(
          __dirname,
          'cloudflare-preview/firebase-admin-firestore-shim.mjs',
        ),
        'firebase/firestore$': path.resolve(
          __dirname,
          'cloudflare-preview/firebase-firestore-ssr-shim.mjs',
        ),
      };
    }
    return config;
  },
  images: {
        // R2 already serves webp. Vercel Image Optimization returns 402
        // OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED on this plan, which blanks catalog cards.
        unoptimized: true,
        qualities: [72, 75, 78],
        formats: ['image/avif', 'image/webp'],
        remotePatterns: [
          { protocol: 'https', hostname: 'i.ibb.co', pathname: '/**' },
          { protocol: 'https', hostname: 'ibb.co', pathname: '/**' },
          {
            protocol: 'https',
            hostname: 'images.primehubmall.com',
            pathname: '/**',
          },
          {
            protocol: 'https',
            hostname: 'pub-157b90419bf04016bdea666e4cbce181.r2.dev',
            pathname: '/**',
          },
        ],
    },
  async headers() {
    return [
      {
        source: '/icons/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/sw.js',
        headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }],
      },
      {
        source: '/.well-known/assetlinks.json',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Cache-Control', value: 'public, max-age=3600' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;

import storefront from 'vinext/server/fetch-handler';

const readMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const publicReads = new Set(['/api/storefront/read']);

// This Worker is isolated from production. It cannot submit an order,
// send notifications, or manage accounts even if a test browser tries to.
export default {
  async fetch(...args: Parameters<typeof storefront.fetch>) {
    const [request] = args;
    const path = new URL(request.url).pathname.replace(/\/+$/, '') || '/';
    if (!readMethods.has(request.method) || (path.startsWith('/api/') && !publicReads.has(path)) || /^\/admin(?:\/|$)/.test(path)) {
      return new Response('Read-only preview; no orders or account changes are accepted.', {
        status: 403,
        headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
      });
    }
    const response = await storefront.fetch(...args);
    const headers = new Headers(response.headers);
    headers.set('x-robots-tag', 'noindex, nofollow');
    if (headers.get('content-type')?.includes('text/html')) {
      headers.append('content-security-policy', "connect-src 'self'; form-action 'self'");
    }
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

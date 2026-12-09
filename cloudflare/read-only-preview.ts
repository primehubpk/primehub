import storefront from 'vinext/server/fetch-handler';

const readMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
const publicReads = new Set(['/api/storefront/read']);
const noStore = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' };

function refuse(error: string, status = 403) {
  return Response.json({ error }, { status, headers: noStore });
}

async function guestQuote(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if ((origin && origin !== url.origin) || request.headers.has('authorization')) return null;
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json') || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let raw = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 32_768) { await reader.cancel(); return null; }
      raw += decoder.decode(value, { stream: true });
    }
    const body = JSON.parse(raw + decoder.decode());
    if (body?.mode !== 'quote' || body.useShoppingCredit || body.voucherCode ||
        !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 15) return null;

    const items = [];
    for (const item of body.items) {
      const productId = item?.productId ?? item?.id;
      const quantity = item?.qty ?? item?.quantity;
      if (typeof productId !== 'string' || !/^[a-zA-Z0-9_-]{1,120}$/.test(productId) ||
          !Number.isInteger(quantity) || quantity < 1 || quantity > 50) return null;
      const color = item?.variant?.color;
      const size = item?.variant?.size;
      if ((color != null && (typeof color !== 'string' || color.length > 100)) ||
          (size != null && (typeof size !== 'string' || size.length > 100))) return null;
      items.push({ productId, quantity, variant: { color, size } });
    }

    // Reconstruct a guest-only request. Auth, cookies, customer info,
    // vouchers, wallet, uploads and order metadata never reach the handler.
    return new Request(new URL('/api/orders', url), {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: 'quote', items, selfCollect: body.selfCollect === true }),
    });
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// Keep this preview read-only unless the owner explicitly sets the runtime flag to "0".
export default {
  async fetch(...args: Parameters<typeof storefront.fetch>) {
    const [request] = args;
    const env = args[1] as { PRIMEHUB_CF_PREVIEW_READONLY?: string } | undefined;
    const readonlyPreview = env?.PRIMEHUB_CF_PREVIEW_READONLY !== '0';
    const path = new URL(request.url).pathname.replace(/\\/+$/, '') || '/';
    if (readonlyPreview) {
      if (path === '/api/orders' && request.method === 'POST') {
        const quote = await guestQuote(request);
        if (!quote) return refuse('Preview only. No orders, vouchers or account changes are accepted.');
        const response = await storefront.fetch(quote, args[1], args[2]);
        const headers = new Headers(response.headers);
        for (const [key, value] of Object.entries(noStore)) headers.set(key, value);
        return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
      }
      if (!readMethods.has(request.method) || (path.startsWith('/api/') && !publicReads.has(path)) || /^\\/admin(?:\\/|$)/.test(path)) {
        return refuse('Read-only preview; no orders or account changes are accepted.');
      }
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

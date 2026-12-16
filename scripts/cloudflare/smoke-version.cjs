const version = process.env.PH_VERSION_ID;
if (!version) throw new Error('PH_VERSION_ID is required');
const worker = 'primehubmall-production';
const header = worker + '="' + version + '"';
const base = process.env.PH_QA_UPSTREAM || 'https://primehubmall.com';
const routes = [
  '/', '/shop', '/deals', '/deals/bogo', '/weekly-deals',
  '/primehubmall/salemela', '/deals/glass-bangles',
  '/category/stainless-steel-bangles', '/category/glass-bangles',
  '/cart', '/checkout', '/admin', '/api/admin/session',
  '/api/admin/orders', '/api/storefront/read?type=settings',
  '/robots.txt', '/sitemap.xml',
];

async function main() {
  let failures = 0;
  for (const route of routes) {
    const started = Date.now();
    try {
      const response = await fetch(new URL(route, base), {
        headers: {
          'Cloudflare-Workers-Version-Overrides': header,
          'Cache-Control': 'no-cache',
        },
        signal: AbortSignal.timeout(25000),
      });
      let bytes = 0;
      let detail = '';
      if (route === '/api/admin/session') {
        const json = await response.json();
        detail = ' authenticated=' + json.authenticated;
      } else {
        const body = Buffer.from(await response.arrayBuffer());
        bytes = body.length;
        if (route === '/' && (response.headers.get('content-type') || '').includes('text/html')) {
          const html = body.toString('utf8');
          const assetMarker = html.indexOf('_next/static/');
          const buildId = assetMarker >= 0 ? html.slice(assetMarker + 13).split('/')[0] : 'not-found';
          detail = ' buildId=' + buildId;
        }
      }
      const expectedUnauthorized = route === '/api/admin/orders' && response.status === 401;
      const ok = (response.status >= 200 && response.status < 400) || expectedUnauthorized;
      if (expectedUnauthorized) detail += ' (expected unauthenticated protection)';
      if (!ok) failures++;
      console.log((ok ? 'PASS ' : 'FAIL ') + response.status + ' ' +
        (Date.now() - started) + 'ms ' + route + ' bytes=' + bytes + detail);
    } catch (error) {
      failures++;
      console.log('FAIL ERR ' + (Date.now() - started) + 'ms ' + route + ' ' +
        error.name + ': ' + error.message);
    }
  }
  console.log('SMOKE_SUMMARY failures=' + failures + ' total=' + routes.length +
    ' worker=' + worker + ' version=' + version);
  if (failures) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; });

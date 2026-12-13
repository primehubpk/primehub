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
        signal: AbortSignal.timeout(20000),
      });
      let bytes = 0;
      let detail = '';
      if (route === '/api/admin/session') {
        const json = await response.json();
        detail = ' authenticated=' + json.authenticated;
      } else {
        bytes = (await response.arrayBuffer()).byteLength;
      }
      const expectedUnauthorized = route === '/api/admin/orders' && response.status === 401;
      const ok = (response.status >= 200 && response.status < 400) || expectedUnauthorized;
      if (!ok) failures++;
      console.log((ok ? 'PASS ' : 'FAIL ') + response.status + ' ' +
        (Date.now() - started) + 'ms ' + route + ' bytes=' + bytes + detail +
        (expectedUnauthorized ? ' (expected unauthenticated protection)' : ''));
    } catch (error) {
      failures++;
      console.log('FAIL ERR ' + route + ' ' + error.name + ': ' + error.message);
    }
  }
  console.log('STABLE_PRODUCTION_SUMMARY failures=' + failures + ' total=' + routes.length);
  if (failures) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; });

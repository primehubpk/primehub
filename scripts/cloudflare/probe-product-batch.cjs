const base = 'http://127.0.0.1:3011';
const categories = [
  '/category/glass-bangles',
  '/category/metal-bangles',
  '/category/kids-metal-bangles',
  '/category/watches',
  '/category/stainless-steel-bangles',
];
async function main() {
  const ids = [];
  const hrefPattern = new RegExp('href="[^"]*product/([^"?]+)"', 'g');
  for (const route of categories) {
    const response = await fetch(base + route, { signal: AbortSignal.timeout(15000) });
    const html = await response.text();
    if (!response.ok) throw new Error(route + ' returned ' + response.status);
    for (const match of html.matchAll(hrefPattern)) {
      if (!ids.includes(match[1])) ids.push(match[1]);
      if (ids.length >= 12) break;
    }
    if (ids.length >= 12) break;
  }
  console.log('REQUEST_PRODUCT_IDS=' + ids.length);
  if (!ids.length) throw new Error('No product IDs were parsed from category cards.');
  const url = base + '/api/storefront/read?type=products&ids=' + encodeURIComponent(JSON.stringify(ids));
  const started = Date.now();
  const response = await fetch(url, { signal: AbortSignal.timeout(25000) });
  const text = await response.text();
  let count = -1;
  try { count = JSON.parse(text).products?.length ?? -1; } catch {}
  console.log('PRODUCT_BATCH status=' + response.status + ' ms=' + (Date.now() - started) +
    ' requested=' + ids.length + ' returned=' + count + ' bytes=' + Buffer.byteLength(text) +
    (response.status >= 500 ? ' body=' + text.slice(0, 200) : ''));
  if (!response.ok || count < 1) process.exitCode = 1;
}
main().catch(error => { console.error(error); process.exitCode = 1; });

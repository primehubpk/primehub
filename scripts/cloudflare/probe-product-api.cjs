const version = process.env.PH_VERSION_ID;
if (!version) throw new Error('PH_VERSION_ID required');
const q = '"';
const h = { 'Cloudflare-Workers-Version-Overrides': 'primehubmall-production=' + q + version + q };
const id = 'avxPhvhmgJ9BxOXQsYwF';
async function check(path) {
  const start = Date.now();
  try {
    const response = await fetch('https://primehubmall.com' + path, {
      headers: h,
      signal: AbortSignal.timeout(25000),
    });
    const body = await response.text();
    console.log(JSON.stringify({
      path, status: response.status, ms: Date.now() - start,
      bytes: Buffer.byteLength(body),
      contentType: response.headers.get('content-type'),
      hasProduct: body.includes('product') || body.includes('Black'),
      errorHint: response.status >= 500 ? body.slice(0, 250) : undefined,
    }));
  } catch (error) {
    console.log(JSON.stringify({ path, error: error.name + ': ' + error.message, ms: Date.now() - start }));
  }
}
(async () => {
  await check('/api/storefront/read?type=product&id=' + encodeURIComponent(id));
  await check('/product/' + id);
})();

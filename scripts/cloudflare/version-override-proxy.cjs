const http = require('node:http');
const { URL } = require('node:url');

const port = Number(process.env.PORT || 3011);
const workerName = process.env.PH_QA_WORKER_NAME || 'primehubmall-production';
const versionId = String(process.env.PH_QA_VERSION_ID || '').trim();
const upstream = new URL(process.env.PH_QA_UPSTREAM || 'https://primehubmall.com');
if (!versionId) throw new Error('PH_QA_VERSION_ID is required');

const override = workerName + '="' + versionId + '"';
const server = http.createServer(async (request, response) => {
  try {
    const target = new URL(request.url || '/', upstream);
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      const lower = name.toLowerCase();
      if (['host', 'connection', 'content-length', 'accept-encoding'].includes(lower)) continue;
      if (Array.isArray(value)) headers.set(name, value.join(', '));
      else if (value !== undefined) headers.set(name, String(value));
    }
    headers.set('Cloudflare-Workers-Version-Overrides', override);

    const hasBody = !['GET', 'HEAD'].includes(request.method || 'GET');
    const upstreamResponse = await fetch(target, {
      method: request.method || 'GET',
      headers,
      body: hasBody ? request : undefined,
      ...(hasBody ? { duplex: 'half' } : {}),
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
    });

    response.statusCode = upstreamResponse.status;
    const setCookies = upstreamResponse.headers.getSetCookie?.() || [];
    for (const [name, value] of upstreamResponse.headers) {
      const lower = name.toLowerCase();
      if (['connection', 'transfer-encoding', 'content-encoding', 'content-length', 'set-cookie'].includes(lower)) continue;
      if (lower === 'location') {
        try {
          const location = new URL(value, target);
          if (location.origin === upstream.origin) {
            response.setHeader('location', 'http://localhost:' + port + location.pathname + location.search + location.hash);
            continue;
          }
        } catch {}
      }
      response.setHeader(name, value);
    }
    if (setCookies.length) response.setHeader('set-cookie', setCookies);

    const body = Buffer.from(await upstreamResponse.arrayBuffer());
    response.end(body);
  } catch (error) {
    response.statusCode = 502;
    response.setHeader('content-type', 'text/plain; charset=utf-8');
    response.end('QA proxy upstream error: ' + (error instanceof Error ? error.message : String(error)));
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log('PrimeHub QA version proxy listening on http://127.0.0.1:' + port);
  console.log('Upstream=' + upstream.origin + ' worker=' + workerName + ' version=' + versionId);
});

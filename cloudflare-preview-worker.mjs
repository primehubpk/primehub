// Cloudflare Worker entrypoint that wraps the generated OpenNext Worker.
// Preview authentication/write protection is enabled only when PH_PREVIEW_READ_ONLY=true.

import openNextWorker from './.open-next/worker.js';
import { normalizeTrackingQueryRequest } from './cloudflare-preview/normalize-tracking-query.mjs';
import { DOQueueHandler as OpenNextDOQueueHandler } from './.open-next/.build/durable-objects/queue.js';

// Export a concrete class from the configured entrypoint so Wrangler can bind
// the Durable Object namespace to the OpenNext cache revalidation queue.
export class DOQueueHandler extends OpenNextDOQueueHandler {}

export {
  DOShardedTagCache,
  BucketCachePurge,
} from './.open-next/worker.js';

function equalConstantTime(actual, expected) {
  if (actual.length !== expected.length) return false;
  let mismatch = 0;
  for (let i = 0; i < actual.length; i += 1) {
    mismatch |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return mismatch === 0;
}

function textResponse(body, status, headers = {}) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'no-store, max-age=0',
      'x-robots-tag': 'noindex, nofollow, noarchive',
      ...headers,
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    if (env.PH_PREVIEW_READ_ONLY === 'true') {
      const expectedBasic = String(env.PH_PREVIEW_BASIC_AUTH || '').trim();
      if (!expectedBasic) {
        return textResponse('Preview access is not configured.', 503);
      }

      const authorization = request.headers.get('authorization') || '';
      const suppliedBasic = authorization.toLowerCase().startsWith('basic ')
        ? authorization.slice(6).trim()
        : '';

      if (!equalConstantTime(suppliedBasic, expectedBasic)) {
        return textResponse('Preview authentication required.', 401, {
          'www-authenticate': 'Basic realm="PrimeHub Preview", charset="UTF-8"',
        });
      }

      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase())) {
        return textResponse('PrimeHub preview is read-only.', 403, {
          'x-primehub-preview-guard': 'read-only',
        });
      }
    }

    // Strip ad click/UTM parameters before OpenNext forms its R2 cache key.
    // The browser URL remains unchanged; functional query parameters are kept.
    const normalizedRequest = normalizeTrackingQueryRequest(request);
    const response = await openNextWorker.fetch(normalizedRequest, env, ctx);
    const headers = new Headers(response.headers);
    if (env.PH_PREVIEW_READ_ONLY === 'true') {
      headers.set('x-robots-tag', 'noindex, nofollow, noarchive');
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};

import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeTrackingQueryRequest } from '../cloudflare-preview/normalize-tracking-query.mjs';

test('removes ad attribution parameters before the Worker cache key is formed', () => {
  const request = new Request(
    'https://primehubmall.com/category/glass-bangles?utm_source=facebook&utm_campaign=december&fbclid=click-123&gclid=google-123&sort=price&variant=gold',
    { headers: { 'x-test-preserved': 'yes' } },
  );
  const normalized = normalizeTrackingQueryRequest(request);
  const url = new URL(normalized.url);

  assert.equal(url.pathname, '/category/glass-bangles');
  assert.equal(url.searchParams.get('utm_source'), null);
  assert.equal(url.searchParams.get('utm_campaign'), null);
  assert.equal(url.searchParams.get('fbclid'), null);
  assert.equal(url.searchParams.get('gclid'), null);
  assert.equal(url.searchParams.get('sort'), 'price');
  assert.equal(url.searchParams.get('variant'), 'gold');
  assert.equal(normalized.headers.get('x-test-preserved'), 'yes');
});

test('returns the original request when there are no tracking parameters', () => {
  const request = new Request('https://primehubmall.com/product/123?variant=large');
  assert.equal(normalizeTrackingQueryRequest(request), request);
});

test('does not rewrite non-GET requests or their functional query parameters', () => {
  const request = new Request('https://primehubmall.com/api/orders?utm_source=facebook&mode=track', {
    method: 'POST',
    body: JSON.stringify({ orderId: 'test-only' }),
    headers: { 'content-type': 'application/json' },
  });
  const normalized = normalizeTrackingQueryRequest(request);
  assert.equal(normalized, request);
  assert.equal(new URL(normalized.url).searchParams.get('utm_source'), 'facebook');
  assert.equal(new URL(normalized.url).searchParams.get('mode'), 'track');
});

test('supports HEAD requests and removes tracking parameters case-insensitively', () => {
  const request = new Request('https://primehubmall.com/shop?UTM_Source=facebook&msclkid=123', {
    method: 'HEAD',
  });
  const normalized = normalizeTrackingQueryRequest(request);
  assert.equal(new URL(normalized.url).search, '');
});

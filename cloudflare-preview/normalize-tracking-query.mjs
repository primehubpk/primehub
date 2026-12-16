const TRACKING_QUERY_KEYS = new Set([
  'fbclid',
  'gclid',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'ttclid',
  'twclid',
  'igshid',
  'li_fat_id',
  'srsltid',
  'gad_source',
  'gad_campaignid',
  'mc_cid',
  'mc_eid',
  'epik',
  '_ga',
  '_gl',
]);

/**
 * Remove advertising attribution parameters before OpenNext builds its
 * incremental-cache key. The browser URL is unchanged, so client-side
 * analytics can still read UTM/click identifiers from window.location.
 * Functional query parameters (search, sort, variant, referral) are retained.
 */
export function normalizeTrackingQueryRequest(request) {
  const method = String(request.method || 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') return request;

  const url = new URL(request.url);
  let changed = false;
  for (const key of Array.from(url.searchParams.keys())) {
    const normalized = key.toLowerCase();
    if (normalized.startsWith('utm_') || TRACKING_QUERY_KEYS.has(normalized)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  return changed ? new Request(url, request) : request;
}

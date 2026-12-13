const LEGACY_R2_BASE = 'https://pub-157b90419bf04016bdea666e4cbce181.r2.dev';
const CUSTOM_R2_BASE = 'https://images.primehubmall.com';
const LOCAL_PRODUCT_IMAGE_MIRRORS: Record<string, string> = {
  'https://i.ibb.co/DHDZjGTQ/1000484301.png': '/products/legacy-1000484301.webp',
  'https://i.ibb.co/Psyfm937/1000482204.jpg': '/products/legacy-1000482204.webp',
  'https://i.ibb.co/xKCnqyjh/1000484302.png': '/products/legacy-1000484302.webp',
  'https://i.ibb.co/ycpJpVCf/1000482291.png': '/products/legacy-1000482291.webp',
};

export function normalizeImageUrl(value?: string | null) {
  const url = String(value || '').trim();
  if (!url) return '';
  const localMirror = LOCAL_PRODUCT_IMAGE_MIRRORS[url];
  if (localMirror) return localMirror;
  // Both hosts serve this owned bucket. Prefer its verified HTTPS public mirror
  // while the branded host has a TLS transport failure; never proxy via Vercel.
  if (url === CUSTOM_R2_BASE) return LEGACY_R2_BASE;
  if (url.startsWith(`${CUSTOM_R2_BASE}/`)) {
    return `${LEGACY_R2_BASE}${url.slice(CUSTOM_R2_BASE.length)}`;
  }
  return url;
}

export function isDirectStorefrontImage(value?: string | null) {
  const url = String(value || '').trim();
  return (
    url.startsWith(`${CUSTOM_R2_BASE}/`) ||
    url.startsWith(`${LEGACY_R2_BASE}/`) ||
    url.startsWith('/products/') ||
    url.startsWith('https://i.ibb.co/')
  );
}

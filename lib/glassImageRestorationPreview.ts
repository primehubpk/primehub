import 'server-only';
import { createHash } from 'node:crypto';
import glassRepairs from '@/scripts/glass-image-repair-20261121.json';
import catalogRepairs from '@/scripts/catalog-image-repair-20261121.json';
const repairs = [...glassRepairs, ...catalogRepairs];
import { normalizeImageUrl } from '@/lib/imageUrl';

// The reviewed repairs are now applied to the live data (Dec 16), so this old
// overlay must stay off on every host; it would otherwise re-swap photos that
// were deliberately kept. Opt-in only for local review.
export const glassImagePreviewEnabled = process.env.PH_IMAGE_REPAIR_PREVIEW === 'true';
export const glassImagePreviewCacheKey = glassImagePreviewEnabled
  ? 'glass-sources-' + createHash('sha256').update(JSON.stringify(repairs)).digest('hex').slice(0, 16)
  : 'live-glass-catalog';

type Repair = { productId: string; oldUrl: string; newUrl: string; width: number; height: number; extra?: { oldUrl: string; newUrl: string }[] };
const byId = new Map((repairs as Repair[]).map(row => [row.productId, row]));
/** Local/preview proposal only. Live records and later Admin uploads always win. */
export function applyGlassImageRestorationPreview<T extends { id?: unknown; [key: string]: any }>(product: T): T {
  if (!glassImagePreviewEnabled) return product;
  const row = byId.get(String(product.id));
  if (!row) return product;
  const old = normalizeImageUrl(row.oldUrl);
  if (normalizeImageUrl(String(product.imageUrl || product.image || '')) !== old) return product;
  const extras = new Map((row.extra || []).map(item => [normalizeImageUrl(item.oldUrl), item.newUrl]));
  function replace(value: any): any {
    if (typeof value === 'string') {
      const key = normalizeImageUrl(value);
      if (key === old) return row!.newUrl;
      const extra = extras.get(key);
      return extra ?? value;
    }
    if (Array.isArray(value)) return value.map(replace);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replace(item)]));
    return value;
  }
  return { ...replace(product), imageWidth: row.width, imageHeight: row.height };
}

import 'server-only';
import { randomBytes } from 'node:crypto';
import { inList, read, readAll, remove, upsert } from './db';
import { photoUrl } from './images';
import { ALL_SIZES, sizeInfo } from './sizes';
import { refreshStore, settingRows } from './store';
import { nextNumber, STATIC_NUMBERS } from './designNumbers';
import { slugify } from './text';

/* eslint-disable @typescript-eslint/no-explicit-any -- payload is schemaless jsonb shared with the uploader bot */
export type Payload = Record<string, any>;
export type Stored = { id: string; payload: Payload };

/** Full labels the shop has always stored for each size; new products use the same words. */
const LABELS: Record<string, string> = {
  '2.2': '2.2 - Small inch (Bareek hand / 10-13 year baby girl)',
  '2.4': '2.4 - Ponay 2 / Apda 2 size',
  '2.6': '2.6 - Sawa 2 (Regular standard size)',
  '2.8': '2.8 - Large (Dhai size / Healthy hand)',
  '8': '8 number — 1–2 year baby, normal hand',
  '10': '10 number — 2–5 year baby, normal hand',
  '12': '12 number — 5–8 year baby, normal hand',
};

const amount = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

/** The one place that knows how a product sits in the database: the payload plus its plain columns. */
export function productRow(id: string, payload: Payload) {
  const image = payload.imageUrl || payload.images?.[0] || null;
  return {
    id,
    title: payload.title ?? null,
    name: payload.name ?? payload.title ?? null,
    description: payload.description ?? null,
    category_id: payload.categoryId ?? null,
    category: payload.category ?? null,
    price: amount(payload.price),
    original_price: amount(payload.originalPrice) || amount(payload.price),
    stock: amount(payload.stock ?? payload.quantity),
    active: payload.active !== false,
    image_url: image,
    images: payload.images ?? [],
    variants: payload.variants ?? [],
    variant_matrix: payload.variantMatrix ?? [],
    payload,
    authoritative_source: 'supabase',
    mirror_status: 'synced',
    mirror_error: null,
    updated_at: payload.updatedAt,
  };
}

export async function saveProducts(products: Stored[]) {
  const updatedAt = new Date().toISOString();
  const unnumbered = products.filter(({ id, payload }) => !STATIC_NUMBERS[id] && !payload.designNo);
  if (unnumbered.length) {
    let next = nextNumber(await readAll<{ no: unknown }>('products', { select: 'id,no:payload->designNo' }, { service: true }));
    for (const product of unnumbered) { product.payload = { ...product.payload, designNo: next }; next += 1; }
  }
  for (let i = 0; i < products.length; i += 50) {
    await upsert('products', products.slice(i, i + 50).map(({ id, payload }) => productRow(id, { ...payload, updatedAt })));
  }
  refreshStore();
}

export const loadProducts = (ids: string[]) => read<Stored>('products', { select: 'id,payload', id: inList(ids) }, { service: true });

export type ProductForm = {
  id?: string;
  title: string;
  category: string;
  price: number;
  oldPrice: number;
  stock: number;
  description: string;
  photos: Array<{ url: string; width?: number; height?: number }>;
  sizes: string[];
  hidden: boolean;
};

export class FormError extends Error {}

/** Turns the short admin form into a full product, keeping everything the form does not show. */
export function buildPayload(form: ProductForm, before: Payload = {}): Payload {
  const title = String(form.title ?? '').trim();
  const category = String(form.category ?? '').trim();
  const price = Math.round(amount(form.price));
  const stock = Math.max(0, Math.floor(amount(form.stock)));
  const photos = (Array.isArray(form.photos) ? form.photos : []).filter((photo) => photoUrl(photo?.url)).slice(0, 12);
  if (title.length < 3) throw new FormError('Naam likhein.');
  if (!category) throw new FormError('Category chunein.');
  if (price < 1) throw new FormError('Qeemat likhein.');
  if (!photos.length) throw new FormError('Kam az kam ek photo lagayein.');

  const now = new Date().toISOString();
  const urls = photos.map((photo) => photo.url);
  const sizes = [...new Set((form.sizes ?? []).map(String))];
  const oldRows: Payload[] = Array.isArray(before.variantMatrix) ? before.variantMatrix : [];
  const oldShorts = new Set(oldRows.map((row) => sizeInfo(String(row.size ?? '')).short));
  const colors = [...new Set(oldRows.map((row) => String(row.color ?? '')))];

  // Rows of sizes that stay are kept as they are; only the price, stock and dead photos are brought up to date.
  const kept = oldRows
    .filter((row) => { const { short } = sizeInfo(String(row.size ?? '')); return !ALL_SIZES.includes(short) || sizes.includes(short); })
    .map((row) => ({ ...row, price, salePrice: price, stock, imageUrl: urls.includes(photoUrl(row.imageUrl)) || urls.includes(row.imageUrl) ? row.imageUrl : urls[0] }));
  const added = sizes
    .filter((size) => !oldShorts.has(size))
    .flatMap((size) => (colors.length ? colors : ['As shown']).map((color) => ({ size: LABELS[size] ?? size, color, price, salePrice: price, stock, active: true, hidden: false, imageUrl: urls[0] })));
  // Every row gets its own id. The old site shared one id between all sizes of a product.
  const variantMatrix = [...kept, ...added].map((row: Payload) => ({ ...row, id: slugify(`${row.color || 'one'} ${sizeInfo(String(row.size ?? '')).short || 'one'}`) || 'one' }))
    .map((row, index, all) => (all.findIndex((other) => other.id === row.id) === index ? row : { ...row, id: `${row.id}-${index + 1}` }));

  const { bogoOffer: _bogo, bogoGroup: _group, bogoBasePrice: _base, ...rest } = before;
  return {
    ...rest,
    title,
    name: title,
    slug: before.slug || `${slugify(title)}-${randomBytes(3).toString('hex')}`,
    category,
    categoryId: before.category === category ? before.categoryId ?? null : null,
    price,
    originalPrice: Math.max(price, Math.round(amount(form.oldPrice))),
    stock,
    description: String(form.description ?? '').trim(),
    imageUrl: urls[0],
    images: urls,
    photoSizes: Object.fromEntries(photos.filter((photo) => photo.width && photo.height).map((photo) => [photo.url, [photo.width, photo.height]])),
    variantMatrix,
    variantSizes: [...new Set(variantMatrix.map((row: Payload) => row.size))],
    hasVariants: variantMatrix.length > 0,
    isWholesale: false,
    active: true,
    published: !form.hidden,
    createdAt: before.createdAt || now,
    updatedAt: now,
  };
}

const DEAL_LISTS: Array<[doc: string, path: string[]]> = [
  ['main', ['glassDealShowcase', 'items']],
  ['main', ['bogoDealShowcase', 'items']],
  ['main', ['weeklyDeals']],
  ['rewards', ['spinWheelSlots']],
];

/**
 * Takes products out of every deal and reward list. The old admin refused to delete a category
 * while any of its products was in such a list; now the lists are simply cleaned.
 */
export async function forgetProducts(ids: string[]) {
  const gone = new Set(ids);
  const docs = new Map((await settingRows(['main', 'rewards'], true)).map((row) => [row.id, structuredClone(row.payload ?? {}) as Payload]));
  const changed = new Set<string>();
  for (const [doc, path] of DEAL_LISTS) {
    let parent: any = docs.get(doc);
    for (const key of path.slice(0, -1)) parent = parent?.[key];
    const key = path[path.length - 1];
    if (!Array.isArray(parent?.[key])) continue;
    const left = parent[key].filter((item: any) => !gone.has(String(item?.productId ?? '')));
    if (left.length !== parent[key].length) { parent[key] = left; changed.add(doc); }
  }
  for (const doc of changed) await saveSetting(doc, docs.get(doc)!);
}

export async function saveSetting(id: string, payload: Payload) {
  const now = new Date().toISOString();
  await upsert('settings', { id, payload: { ...payload, updatedAt: now }, authoritative_source: 'supabase', mirror_status: 'synced', mirror_error: null, updated_at: now });
}

export async function deleteProducts(ids: string[]) {
  if (!ids.length) return;
  await forgetProducts(ids);
  await remove('products', ids);
  refreshStore();
}

/** Ids of every product in a category, found by its name the same way the shop groups them. */
export async function productsInCategory(title: string) {
  const rows = await readAll<{ id: string; category: string | null }>('products', { select: 'id,category:payload->>category' }, { service: true });
  return rows.filter((row) => slugify(row.category ?? '') === slugify(title)).map((row) => row.id);
}

export async function moveProducts(ids: string[], category: string) {
  for (let i = 0; i < ids.length; i += 50) {
    const rows = await loadProducts(ids.slice(i, i + 50));
    await saveProducts(rows.map(({ id, payload }) => ({ id, payload: { ...payload, category, categoryId: null } })));
  }
}

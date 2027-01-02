import { randomBytes } from 'node:crypto';
import { admin } from '@/lib/adminRoute';
import { readAll, remove, upsert } from '@/lib/db';
import { placeOf } from '@/lib/families';
import { deleteProducts, FormError, moveProducts, productsInCategory, type Stored } from '@/lib/products';
import { refreshStore } from '@/lib/store';
import { slugify } from '@/lib/text';

export const runtime = 'nodejs';
export const maxDuration = 60;

export type AdminCategory = { id: string; title: string; photo: string; hidden: boolean; count: number };

const load = () => readAll<Stored>('categories', { select: 'id,payload' }, { service: true });
const titleOf = (row: Stored) => String(row.payload.title || row.payload.name || '').trim();

async function save(id: string, payload: Stored['payload']) {
  const now = new Date().toISOString();
  await upsert('categories', {
    id, name: payload.title, slug: slugify(payload.title), image_url: payload.imageUrl || null, icon_url: payload.imageUrl || null, active: payload.active !== false,
    sort_order: Math.trunc(Number(payload.sortOrder) || 0), payload: { ...payload, updatedAt: now }, authoritative_source: 'supabase', mirror_status: 'synced', updated_at: now,
  });
}

export const GET = admin(async () => {
  const [rows, saved] = await Promise.all([load(), readAll<{ id: string; category: string | null; placed: boolean | null }>('products', { select: 'id,category:payload->>category,placed:payload->placed' }, { service: true })]);
  const products = saved.map((row) => ({ id: row.id, category: placeOf(row) }));
  const counts = new Map<string, number>();
  for (const product of products) counts.set(slugify(product.category ?? ''), (counts.get(slugify(product.category ?? '')) ?? 0) + 1);
  const known = new Set(rows.map((row) => slugify(titleOf(row))));
  const categories = rows
    .sort((a, b) => Number(a.payload.sortOrder ?? 999) - Number(b.payload.sortOrder ?? 999))
    .map((row): AdminCategory => ({ id: row.id, title: titleOf(row), photo: row.payload.coverChosen ? String(row.payload.imageUrl ?? '') : '', hidden: row.payload.active === false || row.payload.hiddenOnHome === true, count: counts.get(slugify(titleOf(row))) ?? 0 }));
  // Products whose category name has no category of its own still have to be reachable.
  const loose = [...new Map(products.filter((product) => product.category && !known.has(slugify(product.category))).map((product) => [slugify(product.category!), product.category!])).values()]
    .map((title): AdminCategory => ({ id: '', title, photo: '', hidden: false, count: counts.get(slugify(title)) ?? 0 }));
  return { categories: [...categories, ...loose] };
});

/** New category, or a changed name, photo or visibility. A new name follows to every product in it. */
export const POST = admin(async (request) => {
  const body = await request.json();
  const title = String(body.title ?? '').trim().slice(0, 60);
  if (title.length < 2) throw new FormError('Category ka naam likhein.');
  const rows = await load();
  const before = rows.find((row) => row.id === body.id);
  if (rows.some((row) => row.id !== body.id && slugify(titleOf(row)) === slugify(title))) throw new FormError('Is naam ki category pehle se hai.');
  const id = before?.id ?? `cat-${slugify(title)}-${randomBytes(3).toString('hex')}`;
  const lowest = Math.max(0, ...rows.map((row) => Number(row.payload.sortOrder) || 0));
  await save(id, {
    sortOrder: lowest + 1, ...before?.payload, title, name: title, slug: slugify(title), active: true, hiddenOnHome: body.hidden === true,
    ...(body.photo ? { imageUrl: String(body.photo), iconUrl: String(body.photo), coverChosen: true } : { coverChosen: false }),
  });
  if (before && titleOf(before) !== title) await moveProducts(await productsInCategory(titleOf(before)), title);
  refreshStore();
  return { ok: true, id };
});

/** Order of the categories, top to bottom. */
export const PATCH = admin(async (request) => {
  const ids: string[] = (await request.json()).ids ?? [];
  const rows = new Map((await load()).map((row) => [row.id, row]));
  for (const [index, id] of ids.entries()) {
    const row = rows.get(id);
    if (row && Number(row.payload.sortOrder) !== index + 1) await save(id, { ...row.payload, title: titleOf(row), sortOrder: index + 1 });
  }
  refreshStore();
});

/** Removes categories. Their products are deleted too, or moved to another category first. */
export const DELETE = admin(async (request) => {
  const body = await request.json();
  const titles = new Set((Array.isArray(body.titles) ? body.titles : []).map((title: string) => slugify(String(title))));
  if (!titles.size) throw new FormError('Pehle category chunein.');
  const moveTo = String(body.moveTo ?? '').trim();
  if (moveTo && titles.has(slugify(moveTo))) throw new FormError('Products ko kisi doosri category mein bhejein.');
  if (!moveTo && body.deleteProducts !== true) throw new FormError('Batayein products ka kya karna hai.');
  let count = 0;
  for (const title of titles) {
    const ids = await productsInCategory(String(title));
    count += ids.length;
    if (moveTo) await moveProducts(ids, moveTo); else await deleteProducts(ids);
  }
  await remove('categories', (await load()).filter((row) => titles.has(slugify(titleOf(row)))).map((row) => row.id));
  refreshStore();
  return { ok: true, products: count };
});

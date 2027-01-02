import { randomBytes } from 'node:crypto';
import { admin } from '@/lib/adminRoute';
import { sizeRows } from '@/lib/catalog';
import { readAll } from '@/lib/db';
import { placeOf } from '@/lib/families';
import { photoUrl } from '@/lib/images';
import { photoRatio } from '@/lib/photoRatios';
import { buildPayload, deleteProducts, FormError, loadProducts, moveProducts, saveProducts, type ProductForm } from '@/lib/products';
import { ALL_SIZES, sizeInfo } from '@/lib/sizes';

export const runtime = 'nodejs';
export const maxDuration = 60;

export type AdminProduct = {
  id: string; title: string; category: string; price: number; oldPrice: number; stock: number; hidden: boolean; wholesale: boolean; photo: string; addedAt: string;
};

type Row = { id: string; title: string | null; category: string | null; price: number | null; originalPrice: number | null; stock: number | null; published: boolean | null; active: boolean | null; isWholesale: boolean | null; imageUrl: string | null; createdAt: string | null; placed: boolean | null };

const text = (value: unknown) => String(value ?? '');
const idList = (value: unknown) => {
  const ids = Array.isArray(value) ? [...new Set(value.map(String).filter(Boolean))] : [];
  if (!ids.length) throw new FormError('Pehle product chunein.');
  return ids;
};

export const GET = admin(async (request) => {
  const id = new URL(request.url).searchParams.get('id');
  if (id) {
    const [row] = await loadProducts([id]);
    if (!row) throw new FormError('Product nahi mila.');
    const p = row.payload;
    const form: ProductForm = {
      id, title: text(p.title ?? p.name), category: placeOf({ id, category: p.category, placed: p.placed }), price: Number(p.price) || 0, oldPrice: Number(p.originalPrice) || 0, stock: Number(p.stock) || 0, description: text(p.description), hidden: p.published === false || p.active === false,
      photos: [...new Set([p.imageUrl, ...(p.images ?? []), ...(p.variantMatrix ?? []).map((variant: { imageUrl?: string }) => variant.imageUrl)].map(photoUrl).filter(Boolean))].map((url) => ({ url, ...(p.photoSizes?.[url] ? { width: p.photoSizes[url][0], height: p.photoSizes[url][1] } : { width: Math.round(photoRatio(url) * 1000), height: 1000 }) })),
      sizes: ALL_SIZES.filter((size) => sizeRows({ ...p, id }).some((variant) => sizeInfo(text(variant.size)).short === size)),
    };
    return { product: form };
  }
  const columns = ['title', 'category', 'price', 'originalPrice', 'stock', 'published', 'active', 'isWholesale', 'imageUrl', 'createdAt', 'placed'].map((name) => `${name}:payload->${name}`).join(',');
  const rows = await readAll<Row>('products', { select: `id,${columns}` }, { service: true });
  const products = rows.map((row): AdminProduct => ({
    id: row.id, title: text(row.title), category: placeOf(row), price: Number(row.price) || 0, oldPrice: Number(row.originalPrice) || 0, stock: Number(row.stock) || 0,
    hidden: row.published === false || row.active === false, wholesale: row.isWholesale === true || /wholesale/i.test(text(row.category)), photo: photoUrl(row.imageUrl), addedAt: text(row.createdAt),
  })).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return { products };
});

/** Save one product from the form. */
export const POST = admin(async (request) => {
  const form = (await request.json()) as ProductForm;
  const [before] = form.id ? await loadProducts([form.id]) : [];
  if (form.id && !before) throw new FormError('Product nahi mila.');
  const id = form.id ?? `ph-${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;
  await saveProducts([{ id, payload: buildPayload(form, before?.payload) }]);
  return { ok: true, id };
});

/** Move, hide or show many at once. */
export const PATCH = admin(async (request) => {
  const body = await request.json();
  const ids = idList(body.ids);
  if (body.category) {
    await moveProducts(ids, text(body.category));
  } else if (typeof body.hidden === 'boolean') {
    for (let i = 0; i < ids.length; i += 50) {
      const rows = await loadProducts(ids.slice(i, i + 50));
      await saveProducts(rows.map(({ id, payload }) => ({ id, payload: { ...payload, published: !body.hidden, active: true } })));
    }
  } else throw new FormError('Kya karna hai, samajh nahi aaya.');
  return { ok: true, count: ids.length };
});

export const DELETE = admin(async (request) => {
  const ids = idList((await request.json()).ids);
  await deleteProducts(ids);
  return { ok: true, count: ids.length };
});

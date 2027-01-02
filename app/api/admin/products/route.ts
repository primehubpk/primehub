import { randomBytes } from 'node:crypto';
import { admin } from '@/lib/adminRoute';
import { dealPrices, isShown, isWholesale, nameOf, priceOf, shownFor, sizeRows } from '@/lib/catalog';
import { readAll } from '@/lib/db';
import { changeDeal, mainSettings } from '@/lib/deals';
import { numberOf } from '@/lib/designNumbers';
import { placeOf } from '@/lib/families';
import { photoUrl } from '@/lib/images';
import { photoRatio } from '@/lib/photoRatios';
import { buildPayload, deleteProducts, FormError, loadProducts, moveProducts, type Payload, type ProductForm, saveProducts } from '@/lib/products';
import { ALL_SIZES, sizeInfo } from '@/lib/sizes';

export const runtime = 'nodejs';
export const maxDuration = 60;

const newId = () => `ph-${Date.now().toString(36)}${randomBytes(4).toString('hex')}`;

/** `no`: the PH number. `off`: why a customer does not see it although it is not hidden: its category is closed, or it is a second copy of another. */
export type AdminProduct = {
  id: string; no: number; title: string; category: string; price: number; oldPrice: number; deal: boolean; stock: number; hidden: boolean; wholesale: boolean; off: '' | 'category' | 'copy'; copyOf: number; photo: string; addedAt: string;
};
type Row = Record<string, unknown> & { id: string };

const text = (value: unknown) => String(value ?? '');
const idList = (value: unknown) => {
  const ids = Array.isArray(value) ? [...new Set(value.map(String).filter(Boolean))] : [];
  if (!ids.length) throw new FormError('Pehle product chunein.');
  return ids;
};

export const GET = admin(async (request) => {
  const id = new URL(request.url).searchParams.get('id');
  const deals = dealPrices(await mainSettings());
  // With a live Mega Deal the form has the price of the deal, because that is what the customer pays.
  if (id) {
    const [row] = await loadProducts([id]);
    if (!row) throw new FormError('Product nahi mila.');
    const p: Payload = { ...row.payload, id };
    const { price, was } = priceOf(p, deals);
    const form: ProductForm = {
      id, title: nameOf(p), category: placeOf({ id, category: p.category, placed: p.placed }), price, oldPrice: was, stock: Number(p.stock) || 0, description: text(p.description), deal: deals.has(id), hidden: p.published === false || p.active === false,
      photos: [...new Set([p.imageUrl, ...(p.images ?? []), ...(p.variantMatrix ?? []).map((variant: { imageUrl?: string }) => variant.imageUrl)].map(photoUrl).filter(Boolean))].map((url) => ({ url, ...(p.photoSizes?.[url] ? { width: p.photoSizes[url][0], height: p.photoSizes[url][1] } : { width: Math.round(photoRatio(url) * 1000), height: 1000 }) })),
      sizes: ALL_SIZES.filter((size) => sizeRows(p).some((variant) => sizeInfo(text(variant.size)).short === size)),
    };
    return { product: form };
  }
  const columns = ['title', 'category', 'price', 'originalPrice', 'stock', 'published', 'active', 'isWholesale', 'imageUrl', 'createdAt', 'placed', 'priceChecked', 'designNo'].map((name) => `${name}:payload->${name}`).join(',');
  const rows = await readAll<Row>('products', { select: `id,${columns}` }, { service: true });
  const numbers = new Map(rows.map((row) => [row.id, numberOf(row.id, row.designNo)]));
  const products = rows.map((row): AdminProduct => {
    const { price, was, deal } = priceOf(row, deals);
    const kept = shownFor(row.id);
    return {
      id: row.id, no: numbers.get(row.id) ?? 0, title: nameOf(row), category: placeOf({ id: row.id, category: text(row.category), placed: row.placed === true }), price, oldPrice: was, deal, stock: Number(row.stock) || 0,
      hidden: row.published === false || row.active === false, wholesale: isWholesale(row), off: kept ? 'copy' : isShown(row) ? '' : 'category', copyOf: kept ? numbers.get(kept) ?? 0 : 0, photo: photoUrl(row.imageUrl), addedAt: text(row.createdAt),
    };
  }).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return { products };
});

/** A photo that Claude put in the inbox becomes a product with an id of its own, so it can never be added twice. */
const INBOX_ID = /^post-[a-z0-9-]{3,60}$/;

/** Save one product from the form, or many new ones at once (`products`), each with a photo of its own. */
export const POST = admin(async (request) => {
  const body = await request.json();
  if (Array.isArray(body.products)) {
    const forms = body.products as ProductForm[];
    if (!forms.length || forms.length > 60) throw new FormError('Ek dafa mein 1 se 60 tak products.');
    const wanted = forms.map((form) => text(form.id)).filter((id) => INBOX_ID.test(id));
    const there = new Set(wanted.length ? (await loadProducts(wanted)).map((row) => row.id) : []);
    // The first photo he chose stands first in the shop, which sorts by time.
    const now = Date.now();
    const fresh = forms.map((form, index) => ({ id: INBOX_ID.test(text(form.id)) ? text(form.id) : newId(), payload: { ...buildPayload(form), createdAt: new Date(now - index).toISOString() } })).filter((product) => !there.has(product.id));
    if (fresh.length) await saveProducts(fresh);
    return { ok: true, saved: fresh.length };
  }
  const form = body as ProductForm;
  const [before] = form.id ? await loadProducts([form.id]) : [];
  if (form.id && !before) throw new FormError('Product nahi mila.');
  const id = form.id ?? newId();
  const payload: Payload = { ...buildPayload(form, before?.payload), priceChecked: true };
  // A product on a Mega Deal: the price is changed on the deal, and its own stays for the day the deal ends.
  const usual = Number(before?.payload.price) || 0;
  if (before && usual > 0 && await changeDeal(id, { dealPrice: payload.price, referencePrice: Math.round(Number(form.oldPrice)) || 0 })) {
    Object.assign(payload, { price: usual, originalPrice: before.payload.originalPrice ?? usual, variantMatrix: payload.variantMatrix.map((row: Payload) => ({ ...row, price: usual, salePrice: usual })) });
  }
  await saveProducts([{ id, payload }]);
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

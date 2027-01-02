import 'server-only';
import { dealPrices, isLive, isShown, shownFor, toProduct } from './catalog';
import { patch, readAll } from './db';
import { PRICED_IDS, untilSaved } from './dealBoxes';
import { numberOf } from './designNumbers';
import { typedPack, UNITS } from './details';
import { FormError, loadProducts, type Payload, productRow, saveSetting } from './products';
import { CARD_COLUMNS, refreshStore, settingRows } from './store';
import type { Product } from './types';

/** One photo saved as more than one product, at different prices. He says which price is right. */
const ONE_PHOTO = [
  ['X1QOfuf1f1ov6s3pvBNk', 'Drk9zpU2DWWFfXWcKYrY'],
  ['0e48NO2aqrtMfpPXV3WT', 'jePpvwrmVf3gCHToljQK', 'mVkNKh2OawhAdQOciYtG'],
  ['CCP6wolyukHoTOWmig3l', 'fdjFxM4miXaFL2vuTNaB'],
  ['1CpVKUjz5Gmvpk5l0bE7', 'z9b49tuEZXc1ob0Wxbcy'],
  ['z2emHEFprYjXoxkgrbqp', 'yBsNVxZiJK4sj4OIowc0'],
  ['knu1JcMxQ0htKeDAEsuf', '2gXLlPpCa7JKvRNeSPIi'],
];

export type Gap = { id: string; no: number; title: string; category: string; price: number; photo: string; ratio: number; box: boolean; about: string };
export type Gaps = { counts: Gap[]; prices: Gap[][]; boxes: number };

/** A bangle product that never says how many it holds. A deal box may say it among its contents. */
export function lacksCount(product: Pick<Product, 'facts' | 'box' | 'category' | 'title'>) {
  if (product.facts.pack || product.box?.inside.some((line) => /^\d+ (?:darjan|set)\b/.test(line))) return false;
  if (/storage/i.test(product.category)) return false;
  return !/jewel|mehe?nd/i.test(product.category) || /bangle|kangan|kada|chura/i.test(product.title);
}

const mainSettings = async () => ((await settingRows(['main'], true))[0]?.payload ?? {}) as Payload;
type Item = { productId?: string; dealPrice?: number; referencePrice?: number };
const dealItems = (main: Payload): Item[] => (Array.isArray(main.glassDealShowcase?.items) ? main.glassDealShowcase.items : []);
const saveDeals = (main: Payload, items: Item[]) => saveSetting('main', { ...main, glassDealShowcase: { ...main.glassDealShowcase, items } });

export async function findGaps(): Promise<Gaps> {
  const [rows, main] = await Promise.all([
    readAll<Record<string, unknown> & { id: string }>('products', { select: `${CARD_COLUMNS},designNo:payload->designNo` }, { service: true }),
    mainSettings(),
  ]);
  const deals = dealPrices(main);
  const shown = new Map(rows.filter((row) => isLive(row) && isShown(row) && !shownFor(row.id)).map((row) => [row.id, { row, product: toProduct(row, deals) }]));
  const gap = (id: string): Gap => {
    const { row, product } = shown.get(id)!;
    return {
      id, no: numberOf(id, row.designNo), title: product.title, category: product.category, price: product.price, photo: product.photo, ratio: product.ratio, box: Boolean(product.box),
      about: [product.facts.pack, product.sizes.length ? `Size ${product.sizes.join(', ')}` : ''].filter(Boolean).join(', '),
    };
  };
  const counts = [...shown].filter(([, { product }]) => product.photo && lacksCount(product)).map(([id]) => gap(id)).sort((a, b) => Number(b.box) - Number(a.box) || a.no - b.no);
  const prices = ONE_PHOTO.map((ids) => ids.filter((id) => shown.has(id)))
    .filter((ids) => new Set(ids.map((id) => shown.get(id)!.product.price)).size > 1 && ids.some((id) => shown.get(id)!.row.priceChecked !== true))
    .map((ids) => ids.filter((id) => shown.get(id)!.row.priceChecked !== true).map(gap));
  return { counts, prices, boxes: boxesToSave(main, rows).length };
}

async function one(id: unknown) {
  const [row] = await loadProducts([String(id ?? '')]);
  if (!row) throw new FormError('Product nahi mila.');
  return row;
}

/** Writes the payload and the named plain columns; every other column of the row stays as it is. */
async function write(id: string, payload: Payload, columns: Array<keyof ReturnType<typeof productRow>> = []) {
  const row = productRow(id, { ...payload, updatedAt: new Date().toISOString() });
  await patch('products', { id: `eq.${id}` }, Object.fromEntries((['payload', 'updated_at', ...columns] as const).map((key) => [key, row[key]])));
  refreshStore();
}

/** Only the count of this one product. Without a number the count is taken off again. */
export async function saveCount(id: unknown, count: unknown, unit: unknown) {
  const { id: known, payload } = await one(id);
  const { pack: _old, ...rest } = payload;
  if (count === null) return write(known, rest);
  const number = Number(count);
  const word = number === 1 && unit === 'jore' ? 'jora' : String(unit);
  if (!Number.isInteger(number) || number < 1 || number > 999 || !(UNITS as readonly string[]).includes(String(unit)) || !typedPack(`${number} ${word}`)) throw new FormError('Kitni hain, number likhein.');
  await write(known, { ...payload, pack: `${number} ${word}` });
}

/** Only the price of this one product: on its Mega Deal when it has one, else on the product and its sizes. */
export async function savePrice(id: unknown, value: unknown) {
  const price = Math.round(Number(value));
  if (!(price >= 10 && price <= 100_000)) throw new FormError('Qeemat theek likhein.');
  const { id: known, payload } = await one(id);
  const main = await mainSettings();
  const items = dealItems(main);
  const checked = { ...payload, priceChecked: true };
  if (items.some((item) => String(item.productId) === known)) {
    await saveDeals(main, items.map((item) => (String(item.productId) === known ? { ...item, dealPrice: price } : item)));
    return write(known, checked);
  }
  await writePrice(known, checked, price);
}

/** The price on the product itself and on each of its sizes. */
async function writePrice(id: string, payload: Payload, price: number) {
  const before = Number(payload.price) || 0;
  const was = Number(payload.originalPrice) || 0;
  await write(id, {
    ...payload, price,
    // No crossed-out price where there was none before.
    originalPrice: was > before ? Math.max(was, price) : price,
    variantMatrix: Array.isArray(payload.variantMatrix) ? payload.variantMatrix.map((row: Payload) => ({ ...row, price, salePrice: price })) : payload.variantMatrix,
  }, ['price', 'original_price', 'variant_matrix']);
}

const boxesToSave = (main: Payload, rows: Array<Record<string, unknown> & { id: string }>) => {
  const deals = new Map(dealItems(main).map((item) => [String(item.productId), Number(item.dealPrice) || 0]));
  return rows.filter((row) => PRICED_IDS.includes(row.id) && row.priceChecked !== true).flatMap((row) => { const next = untilSaved(row.id, deals.get(row.id) ?? (Number(row.price) || 0)); return next ? [{ productId: row.id, dealPrice: next.price, referencePrice: next.was }] : []; });
};

/** The deal box prices of 2 Jan 2027, which until now stand only in lib/dealBoxes.ts. */
export async function saveBoxPrices() {
  const [main, rows] = await Promise.all([mainSettings(), loadProducts(PRICED_IDS)]);
  const next = boxesToSave(main, rows.map(({ id, payload }) => ({ id, price: payload.price, priceChecked: payload.priceChecked })));
  if (!next.length) return 0;
  // One with nothing crossed out is no offer: its price goes on the product, not into the Mega Deals.
  for (const item of next.filter((one) => !one.referencePrice)) await writePrice(item.productId, rows.find((row) => row.id === item.productId)!.payload, item.dealPrice);
  const ids = new Map(next.filter((item) => item.referencePrice).map((item) => [item.productId, item]));
  const items = dealItems(main);
  const kept = items.map((item) => { const now = ids.get(String(item.productId)); ids.delete(String(item.productId)); return now ? { ...item, ...now } : item; });
  await saveDeals(main, [...kept, ...ids.values()]);
  refreshStore();
  return next.length;
}

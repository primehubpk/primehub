import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import { withLooks } from './alike';
import { COPY_OF, dealPrices, isLive, isShown, toCard, toCategories, toProduct, toSettings } from './catalog';
import { inList, read, readAll } from './db';
import type { Card, Category, Product, Settings } from './types';

const TAG = 'store';
const ONE_HOUR = 3600;

/** Only what a card needs. The description is read for its facts (pack, material, colours) and not sent on. */
const CARD_COLUMNS = [
  'id', 'title', 'name', 'category', 'price', 'originalPrice', 'stock', 'active', 'published', 'imageUrl', 'images',
  'variantMatrix', 'isWholesale', 'categoryId', 'createdAt', 'bogoPreviewOnly', 'photoSizes', 'description',
].map((field) => (field === 'id' ? 'id' : `${field}:payload->${field}`)).join(',');

type Row = Record<string, unknown> & { id: string };
type Document = { id: string; payload: Record<string, unknown> | null };

export type Store = { cards: Card[]; categories: Category[]; settings: Settings };

const EMPTY: Store = { cards: [], categories: [], settings: toSettings({}) };

export const settingRows = (ids: string[], fresh = false) =>
  read<Document>('settings', { select: 'id,payload', id: inList(ids) }, { service: fresh });

async function readDocs() {
  const rows = await settingRows(['main', 'general', 'policy', 'contact']);
  return Object.fromEntries(rows.map((row) => [row.id, row.payload ?? {}]));
}

const cachedStore = unstable_cache(async (): Promise<Store> => {
  const [products, categories, docs] = await Promise.all([
    readAll<Row>('products', { select: CARD_COLUMNS }),
    readAll<Document>('categories', { select: 'id,payload' }),
    readDocs(),
  ]);
  const deals = dealPrices(docs.main ?? {});
  const cards = products
    .filter((row) => isLive(row) && isShown(row) && !COPY_OF[row.id])
    .map((row) => withLooks(toCard(toProduct(row, deals))))
    .filter((card) => card.price > 0 && card.photo)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return {
    cards,
    categories: toCategories(categories.map((row) => ({ ...row.payload, id: row.id })), cards),
    settings: toSettings(docs),
  };
}, ['store-v4'], { tags: [TAG], revalidate: ONE_HOUR });

const cachedProduct = unstable_cache(async (id: string): Promise<Product | null> => {
  const [rows, docs] = await Promise.all([
    read<Document>('products', { select: 'id,payload', id: `eq.${id}`, limit: '1' }),
    readDocs(),
  ]);
  const row = rows[0] && { ...rows[0].payload, id: rows[0].id };
  return row && isLive(row) && isShown(row) ? withLooks(toProduct(row, dealPrices(docs.main ?? {}))) : null;
}, ['product-v4'], { tags: [TAG], revalidate: ONE_HOUR });

/**
 * A database hiccup while Vercel builds must not stop the build. At run time the error is
 * thrown on purpose: the visitor then keeps getting the last good copy of the page.
 */
async function duringBuild<T>(work: Promise<T>, fallback: T): Promise<T> {
  if (process.env.NEXT_PHASE !== 'phase-production-build') return work;
  return work.catch(() => fallback);
}

export type ShopReview = { id: string; productId: string; name: string; rating: number; comment: string; photo: string };

/** Every real review: written from an order that was delivered. None is ever made up. */
const cachedReviews = unstable_cache(async (): Promise<ShopReview[]> => {
  const rows = await read<Record<string, unknown>>('reviews', { select: 'id,product_id,name,rating,comment,image_url', verified: 'eq.true', order: 'created_at.desc', limit: '200' }, { service: true });
  return rows.map((row) => ({
    id: String(row.id), productId: String(row.product_id ?? ''), name: String(row.name ?? '').slice(0, 60) || 'Customer',
    rating: Math.min(5, Math.max(1, Number(row.rating) || 5)), comment: String(row.comment ?? '').slice(0, 1200), photo: String(row.image_url ?? ''),
  }));
}, ['reviews-v1'], { tags: [TAG], revalidate: 600 });

/** Reviews are an extra: a problem with them never takes the shop down. */
export const getReviews = () => cachedReviews().catch((): ShopReview[] => []);
export const ratingOf = (reviews: ShopReview[]) => ({ count: reviews.length, average: reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : 0 });

export const getStore = () => duringBuild(cachedStore(), EMPTY);
export const getProduct = (id: string) => duringBuild(cachedProduct(id), null);
export const refreshStore = () => revalidateTag(TAG, { expire: 0 });

/** Orders never trust a cached price or stock. */
export async function freshProducts(ids: string[]) {
  const [rows, docs] = await Promise.all([
    read<Document>('products', { select: 'id,payload', id: inList(ids) }, { service: true }),
    settingRows(['main', 'general', 'contact', 'policy'], true),
  ]);
  const settings = Object.fromEntries(docs.map((row) => [row.id, row.payload ?? {}]));
  const deals = dealPrices(settings.main ?? {});
  const products = new Map<string, Product>();
  for (const row of rows) {
    const full = { ...row.payload, id: row.id };
    if (isLive(full) && isShown(full)) products.set(row.id, toProduct(full, deals));
  }
  return { products, settings: toSettings(settings) };
}

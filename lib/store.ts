import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import { dealPrices, isLive, toCard, toCategories, toProduct, toSettings } from './catalog';
import { inList, read, readAll } from './db';
import type { Card, Category, Product, Settings } from './types';

const TAG = 'store';
const ONE_HOUR = 3600;

/** Only what a card needs; descriptions stay in the database until one product is opened. */
const CARD_COLUMNS = [
  'id', 'title', 'name', 'category', 'price', 'originalPrice', 'stock', 'active', 'published', 'imageUrl', 'images',
  'variantMatrix', 'isWholesale', 'categoryId', 'createdAt', 'bogoPreviewOnly', 'photoSizes',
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
    .filter(isLive)
    .map((row) => toCard(toProduct(row, deals)))
    .filter((card) => card.price > 0 && card.photo)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  return {
    cards,
    categories: toCategories(categories.map((row) => ({ ...row.payload, id: row.id })), cards),
    settings: toSettings(docs),
  };
}, ['store-v1'], { tags: [TAG], revalidate: ONE_HOUR });

const cachedProduct = unstable_cache(async (id: string): Promise<Product | null> => {
  const [rows, docs] = await Promise.all([
    read<Document>('products', { select: 'id,payload', id: `eq.${id}`, limit: '1' }),
    readDocs(),
  ]);
  const row = rows[0] && { ...rows[0].payload, id: rows[0].id };
  return row && isLive(row) ? toProduct(row, dealPrices(docs.main ?? {})) : null;
}, ['product-v1'], { tags: [TAG], revalidate: ONE_HOUR });

/**
 * A database hiccup while Vercel builds must not stop the build. At run time the error is
 * thrown on purpose: the visitor then keeps getting the last good copy of the page.
 */
async function duringBuild<T>(work: Promise<T>, fallback: T): Promise<T> {
  if (process.env.NEXT_PHASE !== 'phase-production-build') return work;
  return work.catch(() => fallback);
}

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
    if (isLive(full)) products.set(row.id, toProduct(full, deals));
  }
  return { products, settings: toSettings(settings) };
}

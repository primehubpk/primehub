import 'server-only';
import { withLooks } from './alike';
import { dealPrices, isLive, isShown, shownFor, TAKEN_OFF, toCard, toCategories, toProduct, toSettings } from './catalog';
import { inList, read, readAll } from './db';
import { kept, keptInside, refreshKept } from './kept';
import type { Texts } from './lang';
import { textsOf } from './texts';
import type { Card, Category, Product, Settings } from './types';

/** Only what a card needs. The description is read for its facts (pack, material, colours) and not sent on. */
export const CARD_COLUMNS = [
  'id', 'title', 'name', 'category', 'price', 'originalPrice', 'stock', 'active', 'published', 'imageUrl', 'images',
  'variantMatrix', 'isWholesale', 'categoryId', 'createdAt', 'bogoPreviewOnly', 'photoSizes', 'description', 'pack', 'priceChecked', 'sizesChecked', 'placed',
].map((field) => (field === 'id' ? 'id' : `${field}:payload->${field}`)).join(',');

type Row = Record<string, unknown> & { id: string };
type Document = { id: string; payload: Record<string, unknown> | null };

export type Store = { cards: Card[]; categories: Category[]; settings: Settings; texts: Texts };

export const settingRows = (ids: string[], fresh = false) =>
  read<Document>('settings', { select: 'id,payload', id: inList(ids) }, { service: fresh });

async function readDocs() {
  const rows = await settingRows(['main', 'general', 'policy', 'contact']);
  // The settings are always there, so an answer without them is a failed read.
  if (!rows.length) throw new Error('The settings came back empty.');
  return Object.fromEntries(rows.map((row) => [row.id, row.payload ?? {}]));
}
/** The same for the product pages, which all need it. */
const keptDocs = keptInside(readDocs, 'docs-v1');

/**
 * A read that fails is thrown, never turned into an empty list, because pages are kept for a day.
 * A build that cannot read the products fails, and the shop that is online stays.
 */
export const getStore = kept(async (): Promise<Store> => {
  const [products, categories, docs] = await Promise.all([
    readAll<Row>('products', { select: CARD_COLUMNS }),
    readAll<Document>('categories', { select: 'id,payload' }),
    readDocs(),
  ]);
  const deals = dealPrices(docs.main ?? {});
  const cards = products
    .filter((row) => isLive(row) && isShown(row) && !shownFor(row.id))
    .map((row) => withLooks(toCard(toProduct(row, deals))))
    .filter((card) => card.price > 0 && card.photo)
    .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  // An answer without products is a failed read too: an empty shop must never be kept as the page.
  if (!cards.length) throw new Error('The product list came back empty.');
  return {
    cards,
    categories: toCategories(categories.map((row) => ({ ...row.payload, id: row.id })), cards),
    settings: toSettings(docs),
    texts: textsOf(docs.main ?? {}),
  };
}, 'store-v9');

export const getProduct = kept(async (id: string): Promise<Product | null> => {
  const [rows, docs] = await Promise.all([
    read<Document>('products', { select: 'id,payload', id: `eq.${id}`, limit: '1' }),
    keptDocs(),
  ]);
  const row = rows[0] && { ...rows[0].payload, id: rows[0].id };
  return row && isLive(row) && isShown(row) ? withLooks(toProduct(row, dealPrices(docs.main ?? {}))) : null;
}, 'product-v8');

export type ShopReview = { id: string; productId: string; name: string; rating: number; comment: string; photo: string };

/** Every real review: written from an order that was delivered. None is ever made up. */
export const getReviews = kept(async (): Promise<ShopReview[]> => {
  const rows = await read<Record<string, unknown>>('reviews', { select: 'id,product_id,name,rating,comment,image_url', verified: 'eq.true', order: 'created_at.desc', limit: '200' }, { service: true });
  return rows.map((row) => ({
    id: String(row.id), productId: String(row.product_id ?? ''), name: String(row.name ?? '').slice(0, 60) || 'Customer',
    rating: Math.min(5, Math.max(1, Number(row.rating) || 5)), comment: String(row.comment ?? '').slice(0, 1200), photo: String(row.image_url ?? ''),
  }));
}, 'reviews-v2', 600);

export const ratingOf = (reviews: ShopReview[]) => ({ count: reviews.length, average: reviews.length ? reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length : 0 });

export const refreshStore = refreshKept;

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
    if (isLive(full) && isShown(full) && !TAKEN_OFF[row.id]) products.set(row.id, toProduct(full, deals));
  }
  return { products, settings: toSettings(settings) };
}

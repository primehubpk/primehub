import { isBogoProduct } from './bogoOffers';
import { isDedicatedDealProduct, resolveGlassOffers, type GlassOfferSettings } from './glassOffers';
import { getEffectivePrice } from './dealPricing';
import { matchesSaleMelaBucket } from './priceBucketUtils';
import { productMatchesCategory } from './categoryUtils';
import { isWholesaleProduct } from './wholesale';

type TimestampLike = {
  toMillis?: () => number;
  seconds?: number;
  _seconds?: number;
};

type HomeCatalogProduct = {
  id?: string;
  title?: string;
  name?: string;
  price?: number;
  normalPrice?: number;
  dealPrice?: number;
  dealDay?: string;
  createdAt?: string | number | Date | TimestampLike;
  updatedAt?: string | number | Date | TimestampLike;
  category?: string;
  categoryId?: string;
  published?: boolean;
  active?: boolean;
  megaDealPrice?: number;
  isWholesale?: boolean;
  bogoOffer?: { enabled?: boolean; unitsPerOffer?: number; unitLabel?: string };
  [key: string]: unknown;
};

type HomeCatalogCategory = {
  id?: string;
  title?: string;
  name?: string;
  slug?: string;
  aliases?: string[];
  sortOrder?: number;
  active?: boolean;
};

type HomeCatalogSettings = {
  glassDealShowcase?: Partial<GlassOfferSettings> | null;
};

const CATEGORY_INITIAL_COUNT = 4;
const SALE_MELA_INITIAL_COUNT = 12;
const WHOLESALE_INITIAL_COUNT = 12;
const NEW_ARRIVALS_INITIAL_COUNT = 12;
const HOME_SEED_FILL_COUNT = 160;

function productTime(product: HomeCatalogProduct) {
  const value = product.createdAt || product.updatedAt;
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const timestamp = value as TimestampLike;
    if (typeof timestamp.toMillis === 'function') return timestamp.toMillis();
    if (typeof timestamp.seconds === 'number') return timestamp.seconds * 1000;
    if (typeof timestamp._seconds === 'number') return timestamp._seconds * 1000;
  }
  const parsed = new Date((value as string | number | Date | undefined) || 0).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function newestFirst(products: HomeCatalogProduct[]) {
  return [...products].sort((a, b) =>
    productTime(b) - productTime(a) || String(b.id).localeCompare(String(a.id)),
  );
}

function effectivePrice(product: HomeCatalogProduct) {
  return getEffectivePrice({
    price: Number(product.normalPrice || product.price || 0),
    dealPrice: Number(product.dealPrice || 0),
    dealDay: String(product.dealDay || ''),
  });
}

/**
 * Keep the complete first-screen content for each homepage rail in the HTML
 * seed, while deferring the full 768+ product catalog to the public read API.
 * Category rails receive their first 12 items, Sale Mela gets 24 per bucket,
 * and curated Glass/BOGO offers are never omitted from the initial render.
 */
export function buildHomeCatalogSeed(
  products: HomeCatalogProduct[],
  categories: HomeCatalogCategory[],
  settings: HomeCatalogSettings = {},
) {
  const all = Array.isArray(products)
    ? products.filter((product) => product && typeof product === 'object' && String(product.id || '').trim())
    : [];
  if (all.length <= HOME_SEED_FILL_COUNT) return all;

  const selected = new Set<string>();
  const add = (product: HomeCatalogProduct) => {
    const id = String(product.id || '').trim();
    if (id) selected.add(id);
  };
  const addMany = (items: HomeCatalogProduct[]) => items.forEach(add);

  const visibleCategories = (Array.isArray(categories) ? categories : [])
    .filter((category) => category?.active !== false && String(category?.title || '').trim())
    .sort((a, b) =>
      Number(a.sortOrder ?? 999) - Number(b.sortOrder ?? 999) ||
      String(a.title).localeCompare(String(b.title)),
    );

  // Preserve the initial 12 server-rendered cards and banner images per category.
  for (const category of visibleCategories) {
    const matches = all.filter((product) =>
      product.published !== false &&
      productMatchesCategory(String(category.title || ''), product, Array.isArray(categories) ? categories : []),
    );
    addMany(matches.slice(0, CATEGORY_INITIAL_COUNT));
  }

  // Preserve every configured Glass offer and every currently published BOGO card.
  const glassConfig = resolveGlassOffers(settings.glassDealShowcase);
  if (glassConfig.enabled) {
    const glassIds = new Set(glassConfig.items.map((item) => item.productId));
    addMany(all.filter((product) => glassIds.has(String(product.id))));
  }
  addMany(all.filter((product) =>
    isBogoProduct(product) && product.active !== false && product.published !== false,
  ));

  const regular = all.filter((product) =>
    product.published !== false &&
    product.active !== false &&
    !isDedicatedDealProduct(product, settings.glassDealShowcase),
  );
  const newestRegular = newestFirst(regular);

  // New Arrivals renders its first 16 products immediately; retain a small buffer.
  addMany(newestRegular.slice(0, NEW_ARRIVALS_INITIAL_COUNT));

  // Sale Mela's three canonical buckets render 24 cards before progressive loading.
  for (const amount of [99, 299, 999]) {
    const matches = newestFirst(regular.filter((product) =>
      !isWholesaleProduct(product) && matchesSaleMelaBucket(effectivePrice(product), amount),
    ));
    addMany(matches.slice(0, SALE_MELA_INITIAL_COUNT));
  }

  // Keep the first wholesale tranche available to the homepage's budget section.
  addMany(newestFirst(all.filter((product) =>
    product.published !== false &&
    product.active !== false &&
    isWholesaleProduct(product),
  )).slice(0, WHOLESALE_INITIAL_COUNT));

  // Fill a small search/navigation buffer without duplicating selected products.
  for (const product of newestRegular) {
    if (selected.size >= HOME_SEED_FILL_COUNT) break;
    add(product);
  }

  // Preserve original database order for category rails and stable homepage ordering.
  return all.filter((product) => selected.has(String(product.id)));
}

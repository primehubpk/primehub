import 'server-only';
import { BRIDAL_SOURCE_ID, BRIDAL_DRAFT_ID, previewBridalCatalog, splitBridalPreview } from '@/lib/bridalSplitPreview';
const bridalSplitEnabled = process.env.PH_BRIDAL_SPLIT_PREVIEW === 'true';
const bridalSplitCacheKey = bridalSplitEnabled ? 'bridal-split-review-v1' : 'bridal-canonical';
import { applyMegaImageRestorationPreview, megaImagePreviewCacheKey } from '@/lib/megaImageRestorationPreview';
import { unstable_cache } from 'next/cache';
import { STOREFRONT_REVALIDATE_SECONDS, publicProductCacheTag } from '@/lib/storefrontCachePolicy';
import { getDualCatalog, getDualCategories, getDualProduct, getDualProductSizeSummaries, getDualStorefrontSettings, getDualSkills } from '@/lib/dualReadServer';
import { getStorefrontSettingsWithBigDealRecovery } from '@/lib/storefrontSettingsServer';
import { getCachedWholesaleVideosSnapshot } from '@/lib/wholesaleVideosServer';
import { applyBogoAvailability, applyBogoOfferPrice } from '@/lib/bogoOffers';
import { applyCollectionPrice, getMegaDealAvailableSizes } from '@/lib/glassOffers';

const CATALOG_RETRY_DELAYS_MS = [0];
const SETTINGS_RETRY_DELAYS_MS = [0];
const PUBLIC_PRIMARY_TIMEOUT_MS = 8000;
// Admin/product writes explicitly invalidate the public-catalog tag, so a longer
// fallback TTL cuts repeated Supabase egress without delaying normal updates.
// Cache the normalized result once, not both the upstream fetch and its wrapper.
const CATALOG_READ_CACHE = { cache: 'no-store' as const, timeoutMs: PUBLIC_PRIMARY_TIMEOUT_MS };
const PRODUCT_READ_CACHE = { cache: 'no-store' as const, timeoutMs: PUBLIC_PRIMARY_TIMEOUT_MS };
const SETTINGS_READ_CACHE = { cache: 'no-store' as const, timeoutMs: PUBLIC_PRIMARY_TIMEOUT_MS };
const SKILLS_READ_CACHE = { cache: 'no-store' as const, timeoutMs: PUBLIC_PRIMARY_TIMEOUT_MS };

function sanitizeLegacyGlassBangleDescription(product: any) {
  const description = String(product?.description || '').trim();
  const legacyTemplate = 'boxed glass bangles ready for gifting and resale';
  if (!description.toLowerCase().includes(legacyTemplate)) return product;

  const title = String(product?.title || product?.name || 'This product').trim();
  const category = String(product?.category || '').toLowerCase();
  const isGlassBangle = category.includes('glass bangle') || /glass\s+bangles?/i.test(title);
  if (isGlassBangle) return product;

  let safeDescription = '';
  if (category.includes('kids garment')) safeDescription = `${title}. Kids clothing item shown in the product photos. Please check the images for the exact design, included pieces and size availability before ordering.`;
  else if (category.includes('hair')) safeDescription = `${title}. Hair accessory shown in the product photos. Please check the images for the exact style and included pieces before ordering.`;
  else if (category.includes('jewellery') || category.includes('jewelry')) safeDescription = `${title}. Jewellery item shown in the product photos. Please check the images for the exact design and included pieces before ordering.`;
  else if (category.includes('handbag') || category.includes('ladies bags')) safeDescription = `${title}. Ladies handbag shown in the product photos. Please check the images for the exact colour, shape and details before ordering.`;
  else if (category.includes('watch')) safeDescription = `${title}. Watch shown in the product photos. Please check the images for the exact dial, strap and included accessories before ordering.`;
  else if (category.includes('kids shoes') || category.includes('footwear')) safeDescription = `${title}. Kids footwear shown in the product photos. Please check the images for the exact design and size availability before ordering.`;
  else if (category.includes('makeup')) safeDescription = `${title}. Makeup item shown in the product photos. Please check the images for the exact shade and included contents before ordering.`;
  else if (category.includes('plastic')) safeDescription = `${title}. Plastic bangles shown in the product photos. Please confirm the required size and pack quantity before ordering.`;
  else if (category.includes('stainless')) safeDescription = `${title}. Stainless-steel bangles shown in the product photos. Please confirm the required size and pack quantity before ordering.`;
  else if (category.includes('metal bangle') || category.includes('kids bangle')) safeDescription = `${title}. Bangle item shown in the product photos. Please confirm the exact design, size and pack quantity before ordering.`;
  else if (category.includes('bridal')) safeDescription = `${title}. Bridal accessory shown in the product photos. Please check the images for the exact design and included pieces before ordering.`;
  else safeDescription = `${title}. Please refer to the product photos for the exact design, colour and included pieces. Confirm the available size and pack quantity before ordering.`;

  return { ...product, description: safeDescription };
}

function supabaseServiceConfig() {
  const url = String(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = String(
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    '',
  ).trim();
  if (!url || !key) throw new Error('Supabase storefront reward access is not configured.');
  return { url, key };
}

export async function getPublicRewardGiftsSnapshot() {
  const { url, key } = supabaseServiceConfig();
  const params = new URLSearchParams();
  params.set('select', 'id,active,payload');
  params.set('active', 'eq.true');
  params.set('order', 'updated_at.desc');
  params.set('limit', '100');
  const response = await fetch(`${url}/rest/v1/reward_gifts?${params.toString()}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    next: { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['rewards'] },
    signal: AbortSignal.timeout(PUBLIC_PRIMARY_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Supabase reward gifts read failed ${response.status}`);
  const rows = await response.json() as any[];
  return (Array.isArray(rows) ? rows : []).map((row) => ({
    ...(row?.payload && typeof row.payload === 'object' ? row.payload : {}),
    id: String(row?.id || ''),
    active: row?.payload?.active ?? row?.active ?? true,
  })).filter((gift) => gift.id && gift.active !== false && Number(gift.pointsCost || 0) > 0);
}

async function wait(ms: number) {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** Bounded, cached size summaries for all variant-bearing products.
 * Full variants never enter the public card catalog.
 */
async function withCardSizeLabels(products: any[]) {
  const missingIds = products.filter(product => product.hasVariants === true &&
    !Array.isArray(product.variantMatrix) && !Array.isArray(product.variants))
    .map(product => String(product.id || '')).filter(Boolean);
  const chunks: string[][] = [];
  for (let i = 0; i < missingIds.length; i += 75) chunks.push(missingIds.slice(i, i + 75));
  const summaries: Record<string, string[]> = {};
  // Limit simultaneous server reads even for a large catalog.
  for (let i = 0; i < chunks.length; i += 3) {
    const batches = await Promise.all(chunks.slice(i, i + 3)
      .map(ids => getDualProductSizeSummaries(ids, CATALOG_READ_CACHE)));
    for (const batch of batches) Object.assign(summaries, batch);
  }
  return previewBridalCatalog(products.map(product => {
    const hasVariants = product.hasVariants === true ||
      (Array.isArray(product.variantMatrix) && product.variantMatrix.length > 0) ||
      (Array.isArray(product.variants) && product.variants.length > 0);
    const availableSizes = hasVariants
      ? summaries[String(product.id)] ?? getMegaDealAvailableSizes(product)
      : [];
    const safeProduct = sanitizeLegacyGlassBangleDescription(product);
    return applyMegaImageRestorationPreview(hasVariants ? { ...safeProduct, availableSizes } : safeProduct);
  }), bridalSplitEnabled);
}

async function loadPublicCatalog() {
  let lastSource = 'empty';

  for (const delay of CATALOG_RETRY_DELAYS_MS) {
    await wait(delay);
    const [result, settings] = await Promise.all([getDualCatalog(CATALOG_READ_CACHE), getStorefrontSettingsSnapshot()]);
    lastSource = result.source;

    if (result.source !== 'empty' && result.products.length > 0) {
      return {
        products: await withCardSizeLabels(result.products.map(product => applyBogoAvailability(applyBogoOfferPrice(applyCollectionPrice(product, settings.glassDealShowcase)), (settings as any).bogoDealShowcase))),
        categories: result.categories,
        source: result.source,
      };
    }
  }

  throw new Error(`Public catalog unavailable after retry (source: ${lastSource}).`);
}

export const getPublicCatalogSnapshot = unstable_cache(
  loadPublicCatalog,
  ['primehub-public-catalog-dual-v16-safe-descriptions', megaImagePreviewCacheKey, bridalSplitCacheKey],
  { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['public-catalog', 'storefront-settings'] },
);

export const getPublicCategoriesSnapshot = unstable_cache(
  () => getDualCategories(CATALOG_READ_CACHE).then((result) => {
    if (result.source === 'empty') throw new Error('Public categories unavailable.');
    return result;
  }),
  ['primehub-public-categories-v2'],
  { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['public-categories'] },
);

export async function getFreshPublicCategoriesSnapshot() {
  const result = await getDualCategories({ cache: 'no-store' });
  if (result.source === 'empty') throw new Error('Public categories unavailable.');
  return result;
}

const CATALOG_SEED_HEAVY_FIELDS = new Set([
  'description',
  'variantMatrix',
  'variantOptions',
  'variantColors',
  'variantSizes',
  'variants',
  'options',
  'colorImages',
]);

/**
 * Catalog pages only need card/search metadata. Full descriptions and variant
 * matrices are fetched from the single-product endpoint when a customer opens
 * or adds an item, so serializing them into every catalog response wastes more
 * than a megabyte on the current catalog (and roughly twice that in RSC HTML).
 */
export function compactPublicCatalogSnapshot<
  T extends { products?: any[]; categories?: any[]; [key: string]: any },
>(snapshot: T): T {
  const products = Array.isArray(snapshot.products)
    ? snapshot.products.map((product) => {
        if (!product || typeof product !== 'object') return product;
        const compact = Object.fromEntries(
          Object.entries(product).filter(([key]) => !CATALOG_SEED_HEAVY_FIELDS.has(key)),
        );
        if (Array.isArray(compact.images) && compact.images.length > 3) {
          // Keep at most two lightweight fallback URLs behind the cover image.
          // This adds no extra Supabase read and lets the storefront recover when
          // one R2 cover object is missing, without shipping full variant payloads.
          compact.images = compact.images.slice(0, 3);
        }
        if (Number(product.megaDealPrice) > 0) compact.availableSizes = Array.isArray(product.availableSizes) ? product.availableSizes : getMegaDealAvailableSizes(product);
        return compact;
      })
    : [];

  return { ...snapshot, products };
}

export async function getFreshPublicCatalogSnapshot() {
  const [result, settings] = await Promise.all([
    getDualCatalog({ cache: 'no-store', timeoutMs: PUBLIC_PRIMARY_TIMEOUT_MS }), getStorefrontSettingsSnapshot(),
  ]);
  if (result.source === 'empty' || result.products.length === 0) {
    throw new Error(`Fresh public catalog unavailable (source: ${result.source}).`);
  }
  return { ...result, products: await withCardSizeLabels(result.products.map(product => applyBogoAvailability(applyBogoOfferPrice(applyCollectionPrice(product, settings.glassDealShowcase)), (settings as any).bogoDealShowcase))) };
}

// Only the public review snapshot can resolve the new draft ID; order validation
// keeps using the authoritative dual-read product, which has no such live SKU.
async function readBridalReviewProduct(id: string, options: typeof PRODUCT_READ_CACHE) {
  const result = await getDualProduct(id, options);
  if (!bridalSplitEnabled || (id !== BRIDAL_SOURCE_ID && id !== BRIDAL_DRAFT_ID)) return result;
  if (id === BRIDAL_DRAFT_ID && result.product) return result;
  const source = id === BRIDAL_SOURCE_ID ? result : await getDualProduct(BRIDAL_SOURCE_ID, options);
  if (!source.product) return result;
  const product = splitBridalPreview(source.product).find(item => item.id === id);
  return product ? { ...source, product } : result;
}
async function loadPublicProduct(productId: string) {
  const id = String(productId || '').trim();
  if (!id) return { product: null, source: 'empty' as const };
  const [result, settings] = await Promise.all([readBridalReviewProduct(id, PRODUCT_READ_CACHE), getStorefrontSettingsSnapshot()]);
  // An upstream outage must not replace a last-good cached product with null.
  if (result.source === 'empty') throw new Error('Public product unavailable.');
  return { ...result, product: result.product ? sanitizeLegacyGlassBangleDescription(applyMegaImageRestorationPreview(applyBogoAvailability(applyBogoOfferPrice(applyCollectionPrice(result.product, settings.glassDealShowcase)), (settings as any).bogoDealShowcase))) : null };
}

export async function getPublicProductSnapshot(productId: string) {
  const id = String(productId || '').trim();
  if (!id) return { product: null, source: 'empty' as const };
  return unstable_cache(
    () => loadPublicProduct(id),
    ['primehub-public-product-dual-v8-safe-descriptions', megaImagePreviewCacheKey, bridalSplitCacheKey, id],
    {
      revalidate: STOREFRONT_REVALIDATE_SECONDS,
      // Keep the roll-up tag for the explicitly requested full catalog refresh.
      tags: ['public-products', publicProductCacheTag(id), 'storefront-settings'],
    },
  )();
}

export async function getPublicProductsSnapshot(productIds: string[]) {
  const ids = Array.from(new Set((productIds || []).map((id) => String(id || '').trim()).filter(Boolean))).slice(0, 24);
  if (!ids.length) return [];
  return Promise.all(ids.map((id) => getPublicProductSnapshot(id)));
}

export async function getFreshPublicProductsSnapshot(productIds: string[], settingsOverride?: Record<string, any>) {
  const ids = Array.from(new Set((productIds || []).map((id) => String(id || '').trim()).filter(Boolean))).slice(0, 24);
  if (!ids.length) return [];
  const [readResults, settings] = await Promise.all([
    Promise.allSettled(ids.map((id) => readBridalReviewProduct(id, PRODUCT_READ_CACHE))),
    settingsOverride ? Promise.resolve(settingsOverride) : getFreshStorefrontSettingsSnapshot(),
  ]);
  return readResults.map((readResult) => {
    if (readResult.status !== 'fulfilled' || !readResult.value.product) {
      return { product: null, source: 'empty' as const };
    }
    const result = readResult.value;
    const product = applyBogoAvailability(
      applyBogoOfferPrice(applyCollectionPrice(result.product, settings.glassDealShowcase)),
      (settings as any).bogoDealShowcase,
    );
    return {
      ...result,
      product: sanitizeLegacyGlassBangleDescription(applyMegaImageRestorationPreview(product)),
    };
  });
}

export async function getFreshPublicProductSnapshot(productId: string) {
  const id = String(productId || '').trim();
  if (!id) return { product: null, source: 'empty' as const };
  const [result] = await getFreshPublicProductsSnapshot([id]);
  return result || { product: null, source: 'empty' as const };
}

async function loadStorefrontSettingsResult() {
  for (const delay of SETTINGS_RETRY_DELAYS_MS) {
    await wait(delay);
    const result = await getStorefrontSettingsWithBigDealRecovery(SETTINGS_READ_CACHE);

    if (result.source !== 'empty' && Object.keys(result.documents).length > 0) {
      return result;
    }
  }

  throw new Error('Storefront settings unavailable after retry.');
}

export const getStorefrontSettingsResultSnapshot = unstable_cache(
  loadStorefrontSettingsResult,
  ['primehub-storefront-settings-dual-v6-unified'],
  { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['storefront-settings'] },
);

// The app-wide settings provider refreshes while a customer keeps a tab open.
// Share one tagged server snapshot so those refreshes do not repeat Supabase
// and Firebase recovery reads for every browser tab.
async function loadPublicStorefrontSettingsDocumentsSnapshot() {
  const result = await getStorefrontSettingsResultSnapshot();
  const main = await mergeFreshStorefrontSettings(result);
  return { ...result.documents, main };
}

export const getPublicStorefrontSettingsDocumentsSnapshot = loadPublicStorefrontSettingsDocumentsSnapshot;

export async function getStorefrontSettingsSnapshot() {
  const result = await getStorefrontSettingsResultSnapshot();
  const documents = result.documents as Record<string, any>;
  const main = documents.main || {};
  const legacy = documents.general || {};
  return { ...legacy, ...main };
}


export async function getFreshRewardSettingsSnapshot() {
  const result = await getDualStorefrontSettings({ cache: 'no-store' });
  return result.documents?.rewards || {};
}

async function loadRewardSettings() {
  const result = await getDualStorefrontSettings(SETTINGS_READ_CACHE);
  return result.documents?.rewards || {};
}

export const getRewardSettingsSnapshot = unstable_cache(
  loadRewardSettings,
  ['primehub-home-reward-settings-dual-v2'],
  { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['storefront-settings', 'rewards'] },
);

async function mergeFreshStorefrontSettings(
  result: Awaited<ReturnType<typeof getStorefrontSettingsWithBigDealRecovery>>,
) {
  const documents = result.documents as Record<string, any>;
  const main = documents.main || {};
  const legacy = documents.general || {};
  const merged = { ...legacy, ...main };

  // Wholesale packages have one authoritative reader. Supabase stays primary and
  // Firebase is consulted only when the primary list is incomplete/unavailable.
  // The wholesale reader also repairs missing fallback items back into Supabase.
  const wholesaleResult = await getCachedWholesaleVideosSnapshot();
  return wholesaleResult.videos.length
    ? { ...merged, wholesaleVideos: wholesaleResult.videos }
    : merged;
}

export async function getFreshStorefrontSettingsDocumentsSnapshot() {
  const result = await getStorefrontSettingsWithBigDealRecovery({ cache: 'no-store' });
  const main = await mergeFreshStorefrontSettings(result);
  return {
    ...(result.documents as Record<string, any>),
    main,
  };
}

export async function getFreshStorefrontSettingsSnapshot() {
  const documents = await getFreshStorefrontSettingsDocumentsSnapshot();
  return documents.main || {};
}

async function loadPrimeSkills() {
  const [skillsResult, settingsResult] = await Promise.all([
    getDualSkills(SKILLS_READ_CACHE),
    getDualStorefrontSettings(SKILLS_READ_CACHE),
  ]);
  const main = settingsResult.documents.main || {};
  return {
    skills: skillsResult.skills,
    skillsPage: main.skillsPage || null,
    source: skillsResult.source,
  };
}

export const getPrimeSkillsSnapshot = unstable_cache(
  loadPrimeSkills,
  ['primehub-prime-skills-dual-v5'],
  { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['prime-skills'] },
);

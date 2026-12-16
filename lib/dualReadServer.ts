import 'server-only';
import { stagedBogoProducts, withStagedBogoCatalog } from '@/lib/stagedBogoCatalogServer';
import { getMegaDealAvailableSizes } from '@/lib/glassOffers';

type ReadMode = 'firebase-primary' | 'supabase-primary' | 'firebase-only' | 'supabase-only';
export type DualReadCacheOptions = { cache?: RequestCache; revalidate?: number; tags?: string[]; timeoutMs?: number };
type NextFetchInit = RequestInit & { next?: { revalidate?: number; tags?: string[] } };

type CatalogSnapshot = { products: any[]; categories: any[]; source: 'firebase' | 'supabase' | 'empty' };
type ProductSnapshot = { product: any | null; source: 'firebase' | 'supabase' | 'empty' };
type CategoriesSnapshot = { categories: any[]; source: 'firebase' | 'supabase' | 'empty' };
type SettingsSnapshot = { documents: Record<string, any>; source: 'firebase' | 'supabase' | 'empty' };
type SkillsSnapshot = { skills: any[]; source: 'firebase' | 'supabase' | 'empty' };

const SUPABASE_READ_TIMEOUT_MS = 3500;
const FIREBASE_FALLBACK_QUOTA_COOLDOWN_MS = 5 * 60 * 1000;
const STOREFRONT_SETTING_IDS = ['main', 'general', 'policy', 'contact', 'rewards'] as const;
let firebaseFallbackBlockedUntil = 0;

async function getFirebaseAdminDb() {
  const { getAdminDb } = await import('@/lib/firebaseAdmin');
  return getAdminDb();
}

class FirebaseFallbackCircuitOpenError extends Error {
  constructor() {
    super('Firebase fallback temporarily paused after a quota exhaustion error.');
    this.name = 'FirebaseFallbackCircuitOpenError';
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error || '');
}

function isSupabaseAuthoritativeMiss(error: unknown) {
  return /^Supabase product .+ was not found\.$/.test(errorMessage(error));
}

function isFirebaseQuotaError(error: unknown) {
  const code = Number((error as any)?.code);
  const message = errorMessage(error);
  return code === 8 || /RESOURCE_EXHAUSTED|quota exceeded/i.test(message);
}

function firebaseFallbackIsBlocked() {
  return Date.now() < firebaseFallbackBlockedUntil;
}

// Catalog pages only need card/filter metadata. Fetching the full products row
// sends descriptions and variant matrices across Supabase on every catalog
// refresh, even though those heavy fields are only needed after opening/adding
// one product. JSON-path projection keeps the storefront shape intact while
// leaving full single-product reads unchanged for variant/cart correctness.
const SUPABASE_CATALOG_PRODUCT_SELECT = [
  'id',
  'title',
  'name',
  'category_id',
  'category',
  'price',
  'original_price',
  'stock',
  'active',
  'image_url',
  'images',
  'payloadTitle:payload->>title',
  'payloadName:payload->>name',
  'payloadCategory:payload->>category',
  'payloadPrice:payload->price',
  'payloadOriginalPrice:payload->originalPrice',
  'payloadStock:payload->stock',
  'payloadQuantity:payload->quantity',
  'payloadActive:payload->active',
  'payloadImageUrl:payload->>imageUrl',
  'payloadImage:payload->>image',
  'payloadImages:payload->images',
  'featured:payload->featured',
  'isFlashSale:payload->isFlashSale',
  'isWeekendSpecial:payload->isWeekendSpecial',
  'priceBucketIds:payload->priceBucketIds',
  'published:payload->published',
  'slug:payload->>slug',
  'videoUrl:payload->>videoUrl',
  'isWholesale:payload->isWholesale',
  'hasVariants:payload->hasVariants',
  'createdAt:payload->>createdAt',
  'updatedAt:payload->>updatedAt',
  'brand:payload->>brand',
  'normalPrice:payload->normalPrice',
  'dealPrice:payload->dealPrice',
  'dealDay:payload->>dealDay',
  'payloadCategoryId:payload->>categoryId',
  // BOGO identity must survive the light public catalog projection.
  'payloadBogoOffer:payload->bogoOffer',
  'payloadBogoPriceIncreaseV1:payload->bogoPriceIncreaseV1',
  'payloadBogoGroup:payload->>bogoGroup',
  'payloadBogoPreviewOnly:payload->bogoPreviewOnly',
].join(',');

function envValue(...names: string[]) {
  for (const name of names) {
    const value = String(process.env[name] || '').trim();
    if (value) return value;
  }
  return '';
}

function mode(): ReadMode {
  // The Firebase Admin Firestore SDK uses runtime protobuf code generation,
  // which Cloudflare Workers blocks. Use the migrated Supabase storefront
  // tables there and avoid loading the Firebase SDK on public page requests.
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return 'supabase-only';
  // The protected Cloudflare Preview deliberately reads only from Supabase.
  // Never invoke Firebase's Node/gRPC Firestore fallback inside Workers.
  if (process.env.PH_PREVIEW_READ_ONLY === 'true') return 'supabase-only';

  const value = String(
    process.env.PRIMEHUB_DATA_READ_MODE ||
    process.env.PRIMEHUB_BACKEND_READ_MODE ||
    'supabase-primary'
  ).trim().toLowerCase();

  if (
    value === 'firebase-primary' ||
    value === 'supabase-primary' ||
    value === 'firebase-only' ||
    value === 'supabase-only'
  ) return value;

  return 'supabase-primary';
}

function serial(value: any): any {
  if (value == null) return value;
  if (Array.isArray(value)) return value.map(serial);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      try { return value.toDate().toISOString(); } catch { return null; }
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serial(item)]));
  }
  return value;
}

function supabaseUrl() {
  return envValue('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
}

function supabasePublicKey() {
  return envValue(
    'SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  );
}

function supabaseServiceKey() {
  return envValue('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_KEY');
}

function supabaseConfigError(kind: 'public' | 'server', url: string, key: string) {
  const environment = envValue('VERCEL_ENV', 'NODE_ENV') || 'unknown';
  const hasPublicKey = Boolean(supabasePublicKey());
  const hasServiceKey = Boolean(supabaseServiceKey());
  return new Error(
    `Supabase ${kind} read credentials are not configured ` +
    `(environment=${environment}, url=${Boolean(url)}, publicKey=${hasPublicKey}, serviceKey=${hasServiceKey}, selectedKey=${Boolean(key)}).`,
  );
}

function isSupabaseConfigError(error: unknown) {
  return error instanceof Error && /^Supabase (public|server) read credentials are not configured /.test(error.message);
}

function shouldProtectPreviewFirebase(error: unknown) {
  return envValue('VERCEL_ENV') === 'preview' && isSupabaseConfigError(error);
}

function supabaseConfig() {
  const url = supabaseUrl();
  const key = supabasePublicKey() || supabaseServiceKey();
  if (!url || !key) throw supabaseConfigError('public', url, key);
  return { url, key };
}

function supabaseServiceConfig() {
  const url = supabaseUrl();
  const key = supabaseServiceKey();
  if (!url || !key) throw supabaseConfigError('server', url, key);
  return { url, key };
}

function readFetchInit(options?: DualReadCacheOptions): NextFetchInit {
  if (!options) return { cache: 'no-store' };
  const next: NextFetchInit['next'] = {};
  if (typeof options.revalidate === 'number') next.revalidate = options.revalidate;
  if (options.tags?.length) next.tags = options.tags;
  return {
    ...(options.cache ? { cache: options.cache } : {}),
    ...(Object.keys(next).length ? { next } : {}),
  };
}

function supabaseReadInit(options?: DualReadCacheOptions): NextFetchInit {
  const timeoutMs = Math.max(500, Number(options?.timeoutMs || SUPABASE_READ_TIMEOUT_MS));
  return {
    ...readFetchInit(options),
    signal: AbortSignal.timeout(timeoutMs),
  };
}

async function sbRows(table: string, select = '*', useServiceRole = false, options?: DualReadCacheOptions) {
  const { url, key } = useServiceRole ? supabaseServiceConfig() : supabaseConfig();
  const response = await fetch(`${url}/rest/v1/${table}?select=${encodeURIComponent(select)}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    ...supabaseReadInit(options),
  });
  if (!response.ok) throw new Error(`Supabase ${table} read failed ${response.status}`);
  return await response.json() as any[];
}

function productFromSupabase(row: any) {
  const payload = row?.payload && typeof row.payload === 'object' ? row.payload : {};
  return {
    ...payload,
    id: row.id,
    title: payload.title ?? row.title ?? payload.name ?? row.name,
    name: payload.name ?? row.name ?? row.title,
    description: payload.description ?? row.description,
    categoryId: payload.categoryId ?? row.category_id,
    category: payload.category ?? row.category,
    price: payload.price ?? row.price,
    originalPrice: payload.originalPrice ?? row.original_price,
    stock: payload.stock ?? payload.quantity ?? row.stock,
    active: payload.active ?? row.active,
    imageUrl: payload.imageUrl ?? payload.image ?? row.image_url,
    images: Array.isArray(payload.images) ? payload.images : (Array.isArray(row.images) ? row.images : []),
    variants: Array.isArray(payload.variants) ? payload.variants : (Array.isArray(row.variants) ? row.variants : []),
    variantMatrix: Array.isArray(payload.variantMatrix) ? payload.variantMatrix : (Array.isArray(row.variant_matrix) ? row.variant_matrix : []),
  };
}

function catalogProductFromSupabase(row: any) {
  return {
    id: row.id,
    title: row.payloadTitle ?? row.title ?? row.payloadName ?? row.name,
    name: row.payloadName ?? row.name ?? row.payloadTitle ?? row.title,
    categoryId: row.payloadCategoryId ?? row.category_id,
    category: row.payloadCategory ?? row.category,
    price: row.payloadPrice ?? row.price,
    originalPrice: row.payloadOriginalPrice ?? row.original_price,
    stock: row.payloadStock ?? row.payloadQuantity ?? row.stock,
    active: row.payloadActive ?? row.active,
    imageUrl: row.payloadImageUrl ?? row.payloadImage ?? row.image_url,
    images: Array.isArray(row.payloadImages)
      ? row.payloadImages
      : (Array.isArray(row.images) ? row.images : []),
    featured: row.featured,
    isFlashSale: row.isFlashSale,
    isWeekendSpecial: row.isWeekendSpecial,
    priceBucketIds: row.priceBucketIds,
    published: row.published,
    slug: row.slug,
    videoUrl: row.videoUrl,
    isWholesale: row.isWholesale,
    hasVariants: row.hasVariants,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    brand: row.brand,
    normalPrice: row.normalPrice,
    dealPrice: row.dealPrice,
    dealDay: row.dealDay,
    bogoOffer: row.payloadBogoOffer,
    bogoPriceIncreaseV1: row.payloadBogoPriceIncreaseV1 === true,
    bogoGroup: row.payloadBogoGroup,
    bogoPreviewOnly: row.payloadBogoPreviewOnly === true,
  };
}

function categoryFromSupabase(row: any) {
  const payload = row?.payload && typeof row.payload === 'object' ? row.payload : {};
  return {
    ...payload,
    id: row.id,
    name: payload.name ?? row.name,
    slug: payload.slug ?? row.slug,
    imageUrl: payload.imageUrl ?? payload.iconUrl ?? row.image_url ?? row.icon_url,
    iconUrl: payload.iconUrl ?? payload.imageUrl ?? row.icon_url ?? row.image_url,
    active: payload.active ?? row.active,
    sortOrder: payload.sortOrder ?? payload.order ?? row.sort_order,
  };
}

function skillFromSupabase(row: any) {
  const payload = row?.payload && typeof row.payload === 'object' ? row.payload : {};
  return {
    ...payload,
    id: row.id,
    title: payload.title ?? payload.name ?? row.title,
    description: payload.description ?? row.description,
    price: payload.price ?? row.price,
    imageUrl: payload.imageUrl ?? payload.image ?? row.image_url,
    active: payload.active ?? row.active,
  };
}

async function firebaseCatalog(): Promise<CatalogSnapshot> {
  const db = await getFirebaseAdminDb();
  const [productsSnap, categoriesSnap] = await Promise.all([
    db.collection('products').get(),
    db.collection('categories').get(),
  ]);
  return {
    products: productsSnap.docs.map((doc) => ({ id: doc.id, ...serial(doc.data()) })),
    categories: categoriesSnap.docs.map((doc) => ({ id: doc.id, ...serial(doc.data()) })),
    source: 'firebase',
  };
}

async function supabaseCatalog(options?: DualReadCacheOptions): Promise<CatalogSnapshot> {
  const [products, categories] = await Promise.all([
    sbRows('products', SUPABASE_CATALOG_PRODUCT_SELECT, false, options),
    sbRows('categories', '*', false, options),
  ]);
  return {
    products: products.map(catalogProductFromSupabase),
    categories: categories.map(categoryFromSupabase),
    source: 'supabase',
  };
}

/**
 * External catalog feeds need the complete product payload: description,
 * variants, tags, shipping metadata and any future product fields. Keep this
 * separate from the storefront's compact catalog projection so adding new
 * product features automatically makes them available to feed builders without
 * increasing normal storefront egress.
 */
async function supabaseFeedCatalog(options?: DualReadCacheOptions): Promise<CatalogSnapshot> {
  const [products, categories] = await Promise.all([
    sbRows('products', '*', false, options),
    sbRows('categories', '*', false, options),
  ]);
  return {
    products: products.map(productFromSupabase),
    categories: categories.map(categoryFromSupabase),
    source: 'supabase',
  };
}

async function firebaseProduct(id: string): Promise<ProductSnapshot> {
  const snapshot = await (await getFirebaseAdminDb()).collection('products').doc(id).get();
  if (!snapshot.exists) throw new Error(`Firebase product ${id} was not found.`);
  return { product: { id: snapshot.id, ...serial(snapshot.data()) }, source: 'firebase' };
}

async function supabaseProduct(id: string, options?: DualReadCacheOptions): Promise<ProductSnapshot> {
  const { url, key } = supabaseConfig();
  const response = await fetch(
    `${url}/rest/v1/products?select=*&id=eq.${encodeURIComponent(id)}&limit=1`,
    {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      ...supabaseReadInit(options),
    },
  );
  if (!response.ok) throw new Error(`Supabase product read failed ${response.status}`);
  const rows = await response.json() as any[];
  // A successful empty query is an authoritative not-found, unlike an outage.
  // ISR can cache the former; it must preserve its last good page on the latter.
  if (!Array.isArray(rows) || rows.length === 0) return { product: null, source: 'supabase' };
  return { product: productFromSupabase(rows[0]), source: 'supabase' };
}

async function firebaseCategories(): Promise<CategoriesSnapshot> {
  const snap = await (await getFirebaseAdminDb()).collection('categories').get();
  return { categories: snap.docs.map((doc) => ({ id: doc.id, ...serial(doc.data()) })), source: 'firebase' };
}

async function supabaseCategories(options?: DualReadCacheOptions): Promise<CategoriesSnapshot> {
  const rows = await sbRows('categories', '*', false, options);
  return { categories: rows.map(categoryFromSupabase), source: 'supabase' };
}

async function firebaseSettings(): Promise<SettingsSnapshot> {
  const snap = await (await getFirebaseAdminDb()).collection('settings').get();
  const documents: Record<string, any> = {};
  for (const doc of snap.docs) documents[doc.id] = serial(doc.data());
  if (Object.keys(documents).length === 0) throw new Error('Firebase settings read returned no rows.');
  return { documents, source: 'firebase' };
}

async function supabaseSettings(options?: DualReadCacheOptions): Promise<SettingsSnapshot> {
  const rows = await sbRows('settings', '*', true, options);
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Supabase settings read returned no rows.');
  const documents: Record<string, any> = {};
  for (const row of rows) documents[String(row.id)] = row?.payload && typeof row.payload === 'object' ? row.payload : {};
  return { documents, source: 'supabase' };
}

async function firebaseStorefrontSettings(): Promise<SettingsSnapshot> {
  const db = await getFirebaseAdminDb();
  const snapshots = await Promise.all(
    STOREFRONT_SETTING_IDS.map((id) => db.collection('settings').doc(id).get()),
  );
  const documents: Record<string, any> = {};
  snapshots.forEach((snapshot, index) => {
    if (snapshot.exists) documents[STOREFRONT_SETTING_IDS[index]] = serial(snapshot.data());
  });
  if (Object.keys(documents).length === 0) throw new Error('Firebase storefront settings read returned no rows.');
  return { documents, source: 'firebase' };
}

async function supabaseStorefrontSettings(options?: DualReadCacheOptions): Promise<SettingsSnapshot> {
  // Only the five explicitly public storefront setting rows are queried here;
  // use the publishable key and the matching RLS allowlist, never service-role.
  const { url, key } = supabaseConfig();
  const params = new URLSearchParams();
  params.set('select', 'id,payload');
  params.set('id', `in.(${STOREFRONT_SETTING_IDS.join(',')})`);
  const response = await fetch(`${url}/rest/v1/settings?${params.toString()}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    ...supabaseReadInit(options),
  });
  if (!response.ok) throw new Error(`Supabase storefront settings read failed ${response.status}`);
  const rows = await response.json() as any[];
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Supabase storefront settings read returned no rows.');
  const documents: Record<string, any> = {};
  for (const row of rows) documents[String(row.id)] = row?.payload && typeof row.payload === 'object' ? row.payload : {};
  return { documents, source: 'supabase' };
}

async function firebaseSkills(): Promise<SkillsSnapshot> {
  const snap = await (await getFirebaseAdminDb()).collection('prime_skills').get();
  return { skills: snap.docs.map((doc) => ({ id: doc.id, ...serial(doc.data()) })), source: 'firebase' };
}

async function supabaseSkills(options?: DualReadCacheOptions): Promise<SkillsSnapshot> {
  const rows = await sbRows('prime_skills', '*', false, options);
  return { skills: rows.map(skillFromSupabase), source: 'supabase' };
}

async function withFallback<T>(firebaseRead: () => Promise<T>, supabaseRead: () => Promise<T>, empty: T): Promise<T> {
  const readMode = mode();
  const attempts: Array<{ source: 'firebase' | 'supabase'; read: () => Promise<T> }> = readMode === 'supabase-primary'
    ? [{ source: 'supabase', read: supabaseRead }, { source: 'firebase', read: firebaseRead }]
    : readMode === 'firebase-primary'
      ? [{ source: 'firebase', read: firebaseRead }, { source: 'supabase', read: supabaseRead }]
      : readMode === 'supabase-only'
        ? [{ source: 'supabase', read: supabaseRead }]
        : [{ source: 'firebase', read: firebaseRead }];

  let lastError: unknown = null;
  for (let index = 0; index < attempts.length; index += 1) {
    const attempt = attempts[index];

    if (attempt.source === 'firebase' && firebaseFallbackIsBlocked()) {
      lastError = new FirebaseFallbackCircuitOpenError();
      continue;
    }

    try {
      return await attempt.read();
    } catch (error) {
      lastError = error;

      // Supabase is the verified storefront authority after cutover. A missing
      // product is a valid not-found result, not a reason to query Firebase again.
      if (attempt.source === 'supabase' && readMode === 'supabase-primary' && isSupabaseAuthoritativeMiss(error)) {
        return empty;
      }

      if (attempt.source === 'firebase' && isFirebaseQuotaError(error)) {
        firebaseFallbackBlockedUntil = Date.now() + FIREBASE_FALLBACK_QUOTA_COOLDOWN_MS;
        console.error('PrimeHub Firebase fallback paused for 5 minutes after quota exhaustion.');
      } else {
        console.warn('PrimeHub dual-read attempt failed', error);
      }

      if (readMode === 'supabase-primary' && attempt.source === 'supabase' && shouldProtectPreviewFirebase(error)) {
        console.error('PrimeHub Preview is missing Supabase credentials; Firebase fallback skipped to protect quota.');
        return empty;
      }
    }
  }

  if (lastError && !(lastError instanceof FirebaseFallbackCircuitOpenError)) {
    console.error('PrimeHub dual-read exhausted all configured sources', lastError);
  }
  return empty;
}

// Local, read-only UI preview of real published storefront data. A separate
// Git worktree has no production server credentials; never put service keys in
// that worktree or copy browser sessions. This cannot run on Vercel builds.
type PublishedPublicRead = 'catalog' | 'categories' | 'settings' | 'skills' | 'product';
function allowLocalPublishedPreview() {
  return process.env.NODE_ENV === 'development' && !process.env.VERCEL && !process.env.VERCEL_ENV;
}

async function withLocalPublishedPreview<T extends { source: 'firebase' | 'supabase' | 'empty' }>(
  primary: Promise<T>,
  type: PublishedPublicRead,
  normalize: (data: any) => T | null,
  productId?: string,
): Promise<T> {
  const result = await primary;
  if (result.source !== 'empty' || !allowLocalPublishedPreview()) return result;

  try {
    const url = new URL('https://www.primehubmall.com/api/storefront/read');
    url.searchParams.set('type', type);
    if (type === 'product' && productId) url.searchParams.set('id', productId);
    // Fetch only existing public GET endpoints, without cookies, API tokens or
    // customer credentials. No proxy of cart, wallet or Admin actions.
    const response = await fetch(url.toString(), {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(`Published public ${type} response: ${response.status}`);
    const normalized = normalize(await response.json());
    if (normalized) {
      console.info(`[local-preview] Published public ${type} read used; no server credentials copied.`);
      return normalized;
    }
  } catch (error) {
    console.warn(`[local-preview] Published public ${type} read unavailable`, error);
  }
  return result;
}

export function getDualCatalog(options?: DualReadCacheOptions) {
  return withLocalPublishedPreview<CatalogSnapshot>(
    withFallback(
      firebaseCatalog,
      () => supabaseCatalog(options),
      { products: [], categories: [], source: 'empty' as const },
    ),
    'catalog',
    (data): CatalogSnapshot | null => Array.isArray(data?.products) && data.products.length > 0
      ? { products: data.products, categories: Array.isArray(data.categories) ? data.categories : [], source: 'supabase' }
      : null,
  ).then(withStagedBogoCatalog);
}
export function getDualFeedCatalog(options?: DualReadCacheOptions) {
  return withFallback(
    firebaseCatalog,
    () => supabaseFeedCatalog(options),
    { products: [], categories: [], source: 'empty' as const },
  );
}

export function getDualProduct(id: string, options?: DualReadCacheOptions) {
  const productId = String(id || '').trim();
  if (!productId) return Promise.resolve({ product: null, source: 'empty' as const });
  const staged = stagedBogoProducts().find(product => product.id === productId);
  if (staged) return Promise.resolve({ product: staged, source: 'supabase' as const });
  return withLocalPublishedPreview<ProductSnapshot>(
    withFallback(
      () => firebaseProduct(productId),
      () => supabaseProduct(productId, options),
      { product: null, source: 'empty' as const },
    ),
    'product',
    (data): ProductSnapshot | null => data?.product && typeof data.product === 'object'
      ? { product: data.product, source: 'supabase' }
      : null,
    productId,
  );
}

export function getDualCategories(options?: DualReadCacheOptions) {
  return withLocalPublishedPreview<CategoriesSnapshot>(
    withFallback(
      firebaseCategories,
      () => supabaseCategories(options),
      { categories: [], source: 'empty' as const },
    ),
    'categories',
    (data): CategoriesSnapshot | null => Array.isArray(data?.categories) && data.categories.length > 0
      ? { categories: data.categories, source: 'supabase' }
      : null,
  );
}

export function getDualSettings(options?: DualReadCacheOptions) {
  return withFallback(
    firebaseSettings,
    () => supabaseSettings(options),
    { documents: {}, source: 'empty' as const },
  );
}

export function getDualStorefrontSettings(options?: DualReadCacheOptions) {
  return withLocalPublishedPreview<SettingsSnapshot>(
    withFallback(
      firebaseStorefrontSettings,
      () => supabaseStorefrontSettings(options),
      { documents: {}, source: 'empty' as const },
    ),
    'settings',
    (data): SettingsSnapshot | null => data?.documents && typeof data.documents === 'object' && Object.keys(data.documents).length > 0
      ? { documents: data.documents, source: 'supabase' }
      : null,
  );
}

export function getDualSkills(options?: DualReadCacheOptions) {
  return withLocalPublishedPreview<SkillsSnapshot>(
    withFallback(
      firebaseSkills,
      () => supabaseSkills(options),
      { skills: [], source: 'empty' as const },
    ),
    'skills',
    (data): SkillsSnapshot | null => Array.isArray(data?.skills)
      ? { skills: data.skills, source: 'supabase' }
      : null,
  );
}

export function getConfiguredReadMode() {
  return mode();
}

/** One bounded server read for Mega size labels; full matrices never enter catalog HTML. */
export async function getDualProductSizeSummaries(productIds: string[], options?: DualReadCacheOptions): Promise<Record<string, string[]>> {
  const ids = Array.from(new Set(productIds.map(id => String(id).trim()).filter(Boolean))).slice(0, 100);
  if (!ids.length) return {};
  return withFallback<Record<string, string[]>>(
    async () => {
      const db = await getFirebaseAdminDb();
      const docs = await db.getAll(...ids.map(id => db.collection('products').doc(id)));
      return Object.fromEntries(docs.filter(doc => doc.exists).map(doc => [doc.id, getMegaDealAvailableSizes(doc.data() || {})]));
    },
    async () => {
      const { url, key } = supabaseConfig();
      const params = new URLSearchParams({
        select: 'id,stock,variant_matrix,variants,payloadMatrix:payload->variantMatrix,payloadVariants:payload->variants,payloadStock:payload->stock,hasVariants:payload->hasVariants',
        id: 'in.(' + ids.map(id => '"' + id.replace(/["\\\\]/g, '') + '"').join(',') + ')',
      });
      const response = await fetch(url + '/rest/v1/products?' + params, {
        headers: { apikey: key, Authorization: 'Bearer ' + key }, ...supabaseReadInit(options),
      });
      if (!response.ok) throw new Error('Mega size summary read failed ' + response.status);
      const rows = await response.json() as any[];
      return Object.fromEntries(rows.map(row => [row.id, getMegaDealAvailableSizes({
        hasVariants: row.hasVariants, stock: row.payloadStock ?? row.stock,
        variantMatrix: Array.isArray(row.payloadMatrix) ? row.payloadMatrix : row.variant_matrix,
        variants: Array.isArray(row.payloadVariants) ? row.payloadVariants : row.variants,
      })]));
    },
    {},
  );
}

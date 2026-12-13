import 'server-only';
import { unstable_cache } from 'next/cache';
import { STOREFRONT_REVALIDATE_SECONDS } from '@/lib/storefrontCachePolicy';
import { getDualStorefrontSettings, type DualReadCacheOptions } from '@/lib/dualReadServer';

async function getFirebaseAdminDb() {
  const { getAdminDb } = await import('@/lib/firebaseAdmin');
  return getAdminDb();
}
import { unifyStorefrontDeals } from '@/lib/glassOffers';

const SLOT_COUNT = 7;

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

function completeBigDealSlotCount(raw: any) {
  const images = Array.isArray(raw?.imageUrls) ? raw.imageUrls : [];
  const productIds = Array.isArray(raw?.productIds) ? raw.productIds : [];
  const titles = Array.isArray(raw?.titles) ? raw.titles : [];
  const originalPrices = Array.isArray(raw?.originalPrices) ? raw.originalPrices : [];
  const dealPrices = Array.isArray(raw?.dealPrices) ? raw.dealPrices : [];

  return Array.from({ length: SLOT_COUNT }, (_, index) => {
    const originalPrice = Number(originalPrices[index] || 0);
    const dealPrice = Number(dealPrices[index] || 0);
    return Boolean(
      String(images[index] || '').trim() &&
      String(productIds[index] || '').trim() &&
      String(titles[index] || '').trim() &&
      originalPrice > 0 &&
      dealPrice > 0 &&
      dealPrice < originalPrice,
    );
  }).filter(Boolean).length;
}

function dedicatedDeal(main: any) {
  return main?.bigDeal && typeof main.bigDeal === 'object' ? main.bigDeal : null;
}

function legacyManagerRotation(main: any) {
  const legacy = main?.dailyDeal && typeof main.dailyDeal === 'object' ? main.dailyDeal : null;
  return legacy && completeBigDealSlotCount(legacy) >= SLOT_COUNT ? legacy : null;
}

function withStorefrontBigDeal(result: Awaited<ReturnType<typeof getDualStorefrontSettings>>, deal: any) {
  const main = result.documents?.main && typeof result.documents.main === 'object'
    ? result.documents.main
    : {};
  return {
    ...result,
    documents: {
      ...result.documents,
      main: {
        ...main,
        dailyDeal: deal || null,
      },
    },
  };
}

async function readFirebaseBigDealCandidates() {
  const snapshot = await (await getFirebaseAdminDb()).collection('settings').doc('main').get();
  if (!snapshot.exists) return { dedicated: null, legacyRotation: null };
  const data = serial(snapshot.data() || {});
  return {
    dedicated: dedicatedDeal(data),
    legacyRotation: legacyManagerRotation(data),
  };
}

const getCachedFirebaseBigDealCandidates = unstable_cache(
  readFirebaseBigDealCandidates,
  ['primehub-storefront-big-deal-dedicated-recovery-v1'],
  { revalidate: STOREFRONT_REVALIDATE_SECONDS, tags: ['storefront-settings'] },
);

async function getFirebaseBigDealCandidates(_cacheOptions?: DualReadCacheOptions) {
  // Firebase is recovery-only after Supabase cutover. Keep this lookup cached even
  // when the caller asks for fresh Supabase settings so client refreshes cannot
  // turn into repeated Firestore reads.
  return getCachedFirebaseBigDealCandidates();
}

async function getLegacyStorefrontSettingsWithBigDealRecovery(cacheOptions?: DualReadCacheOptions) {
  const result = await getDualStorefrontSettings(cacheOptions);
  const main = result.documents?.main && typeof result.documents.main === 'object'
    ? result.documents.main
    : {};

  const primaryDedicated = dedicatedDeal(main);
  if (primaryDedicated) return withStorefrontBigDeal(result, primaryDedicated);

  // Trust complete Supabase data before consulting the recovery database. The old
  // order performed a Firebase read even when a valid legacy rotation was already
  // present in Supabase.
  const primaryLegacyRotation = legacyManagerRotation(main);
  if (primaryLegacyRotation) return withStorefrontBigDeal(result, primaryLegacyRotation);

  if (result.source === 'supabase' && process.env.PH_PREVIEW_READ_ONLY !== 'true' && process.env.PH_CLOUDFLARE_WORKER !== 'true') {
    try {
      const firebaseCandidates = await getFirebaseBigDealCandidates(cacheOptions);
      if (firebaseCandidates.dedicated) {
        console.warn('PrimeHub Big Deal storefront recovered the dedicated Firebase copy while Supabase catches up.');
        return withStorefrontBigDeal(result, firebaseCandidates.dedicated);
      }
      if (firebaseCandidates.legacyRotation) {
        console.warn('PrimeHub Big Deal storefront recovered a legacy 7-slot manager rotation for migration.');
        return withStorefrontBigDeal(result, firebaseCandidates.legacyRotation);
      }
    } catch (error) {
      console.warn('PrimeHub Big Deal Firebase recovery lookup skipped', error);
    }
  }

  return withStorefrontBigDeal(result, null);
}

export async function getStorefrontSettingsWithBigDealRecovery(cacheOptions?: DualReadCacheOptions) {
  const result = await getLegacyStorefrontSettingsWithBigDealRecovery(cacheOptions);
  if (result.source === 'empty') return result;
  const documents: Record<string, any> = result.documents;
  return { ...result, documents: { ...documents,
    main: unifyStorefrontDeals({ ...(documents.general || {}), ...(documents.main || {}) }),
  } };
}

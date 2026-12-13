import HomePageClient from '@/components/HomePageClient';
import { buildHomeCatalogSeed } from '@/lib/homeCatalogSeed';
import { cookies } from 'next/headers';
import { compactPublicCatalogSnapshot, getPublicCatalogSnapshot, getStorefrontSettingsResultSnapshot } from '@/lib/publicCatalogServer';
import type { SkillItem } from '@/components/SkillsShowcase';
import { pakistanNowWeekday } from '@/lib/weeklyDealUtils';
import type { Category, SiteSettings } from '@/lib/types';
import type { Product } from '@/components/shop/ShopTypes';

// Admin changes invalidate catalog/settings; the unified collection is open every day.
// The catalog snapshots remain cached independently. Only the HTML ordering is
// per request, so the first visible product never flashes an old static rail.
// Cloudflare Free Workers have a 10 ms CPU budget. The storefront's full
// server-rendered catalog exceeds it, so ship the build-time HTML as an asset
// there; the client refreshes catalog data from the public read API.
export const dynamic = 'force-static';

export default async function HomePage() {
  const requestCookies = await cookies();
  const previousFirst: Record<string, string> = {};
  for (const entry of requestCookies.getAll()) {
    if (!entry.name.startsWith('ph-vis-')) continue;
    try {
      const name = decodeURIComponent(entry.name.slice('ph-vis-'.length));
      const id = decodeURIComponent(entry.value);
      if (name.length < 100 && id.length < 100) previousFirst[name] = id;
    } catch { /* Ignore malformed non-sensitive display cookies. */ }
  }
  // The static snapshot has no per-request seed; the browser assigns a fresh
  // visit order before paint and persists the previous lead product locally.
  const visitSeed = null;
  const [catalogResult, settingsResult] = await Promise.allSettled([
    getPublicCatalogSnapshot(),
    getStorefrontSettingsResultSnapshot(),
  ]);

  const snapshot = catalogResult.status === 'fulfilled'
    ? compactPublicCatalogSnapshot(catalogResult.value)
    : { products: [], categories: [] };
  const settingsDocuments = settingsResult.status === 'fulfilled'
    ? (settingsResult.value.documents as Record<string, any>)
    : {};
  const rawSettings = {
    ...(settingsDocuments.general || {}),
    ...(settingsDocuments.main || {}),
  };
  const rewardSettings = settingsDocuments.rewards || {};
  // Lower-page wholesale videos are fetched only when their rail approaches the viewport.
  const { wholesaleVideos: _deferredWholesaleVideos, ...homeSettings } = rawSettings;
  const initialSettings: Record<string, any> = {
    ...homeSettings,
    homeRewardSettings: rewardSettings,
  };
  const homeInitialProducts = buildHomeCatalogSeed(
    snapshot.products,
    snapshot.categories,
    initialSettings,
  );
  // Always hydrate the complete public catalog after the first paint. The build-time
  // snapshot may itself be truncated or stale, even when its size matches the seed.
  const initialCatalogDeferred = true;
  // Skills and wholesale are below the first storefront sections; defer their public reads to viewport entry.
  const initialSkills: SkillItem[] = [];
  const initialSkillsPage = null;

  const today = pakistanNowWeekday(new Date());

  return (
    <>
      <HomePageClient
        visitSeed={visitSeed}
        previousFirst={previousFirst}
        initialProducts={homeInitialProducts as Product[]}
        initialCatalogDeferred={initialCatalogDeferred}
        initialCategories={snapshot.categories as Category[]}
        initialSettings={initialSettings as Partial<SiteSettings>}
        initialWeekday={today}
        initialSkills={initialSkills}
        initialSkillsPage={initialSkillsPage}
      />
    </>
  );
}

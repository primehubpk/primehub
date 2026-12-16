import { NextResponse } from 'next/server';
import { getConfiguredReadMode } from '@/lib/dualReadServer';
import {
  compactPublicCatalogSnapshot,
  getPublicCatalogSnapshot,
  getPublicCategoriesSnapshot,
  getFreshPublicProductsSnapshot,
  getFreshStorefrontSettingsSnapshot,
  getFreshPublicProductSnapshot,
  getPublicStorefrontSettingsDocumentsSnapshot,
  getPrimeSkillsSnapshot,
  getPublicRewardGiftsSnapshot,
  getRewardSettingsSnapshot,
} from '@/lib/publicCatalogServer';

export const runtime = 'nodejs';

const FRESH_BROWSER_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
};

const PUBLIC_SHORT_CACHE_HEADERS = {
  'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
};
const PUBLIC_LONG_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
};

function requestedProductIds(url: URL) {
  try {
    const parsed = JSON.parse(String(url.searchParams.get('ids') || '[]'));
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .map((id) => String(id || '').trim())
          .filter(Boolean),
      ),
    ).slice(0, 24);
  } catch {
    return [];
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const type = String(url.searchParams.get('type') || 'catalog');
  const publicHeaders = url.searchParams.get('refresh') === '1' ? FRESH_BROWSER_HEADERS : PUBLIC_SHORT_CACHE_HEADERS;
  const longPublicHeaders = url.searchParams.get('refresh') === '1' ? FRESH_BROWSER_HEADERS : PUBLIC_LONG_CACHE_HEADERS;
  try {
    if (type === 'categories') {
      const result = await getPublicCategoriesSnapshot();
      return NextResponse.json(result, { headers: publicHeaders });
    }
    if (type === 'settings') {
      const documents = await getPublicStorefrontSettingsDocumentsSnapshot();
      return NextResponse.json(
        { documents, source: 'cached-public', mode: getConfiguredReadMode() },
        { headers: publicHeaders },
      );
    }
    if (type === 'skills') {
      const result = await getPrimeSkillsSnapshot();
      return NextResponse.json(
        { skills: result.skills, source: result.source, mode: getConfiguredReadMode() },
        { headers: longPublicHeaders },
      );
    }
    if (type === 'rewards') {
      const [gifts, settings] = await Promise.all([
        getPublicRewardGiftsSnapshot(),
        getRewardSettingsSnapshot(),
      ]);
      return NextResponse.json(
        { gifts, settings, source: 'supabase-cache', mode: getConfiguredReadMode() },
        { headers: longPublicHeaders },
      );
    }
    if (type === 'products') {
      const ids = requestedProductIds(url);
      if (ids.length === 0) {
        return NextResponse.json({ error: 'At least one product id is required.' }, { status: 400 });
      }
      // Read a small group at a time with one shared settings snapshot. This
      // keeps the product-detail payload complete without 24 parallel cache jobs.
      const settings = await getFreshStorefrontSettingsSnapshot();
      const products: any[] = [];
      for (let offset = 0; offset < ids.length; offset += 6) {
        const results = await getFreshPublicProductsSnapshot(ids.slice(offset, offset + 6), settings);
        products.push(...results.map((result) => result.product).filter(Boolean));
      }
      return NextResponse.json(
        { products, source: 'cached-public', mode: getConfiguredReadMode() },
        { headers: publicHeaders },
      );
    }
    if (type === 'product') {
      const id = String(url.searchParams.get('id') || '').trim();
      if (!id) {
        return NextResponse.json({ error: 'Product id is required.' }, { status: 400 });
      }
      const result = await getFreshPublicProductSnapshot(id);
      if (!result.product) {
        return NextResponse.json(
          { error: 'Product not found.', mode: getConfiguredReadMode() },
          { status: 404, headers: FRESH_BROWSER_HEADERS },
        );
      }
      return NextResponse.json(
        { ...result, source: 'fresh', mode: getConfiguredReadMode() },
        { headers: FRESH_BROWSER_HEADERS },
      );
    }
    if (type !== 'catalog') {
      return NextResponse.json({ error: 'Unknown storefront read type.' }, { status: 400, headers: FRESH_BROWSER_HEADERS });
    }
    // Browser requests stay no-store, but the server-side catalog read is shared
    // through the tagged cache. Admin/product writes invalidate that tag, so open
    // storefronts still see updates on their existing refresh cycle without every
    // customer tab triggering another full Supabase catalog transfer.
    const result = compactPublicCatalogSnapshot(await getPublicCatalogSnapshot());
    return NextResponse.json(
      { ...result, mode: getConfiguredReadMode() },
      { headers: publicHeaders },
    );
  } catch (error) {
    console.error('storefront dual read failed', error);
    return NextResponse.json(
      { error: 'Storefront data unavailable.' },
      { status: 503, headers: FRESH_BROWSER_HEADERS },
    );
  }
}

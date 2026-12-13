import type { Metadata } from 'next';
import { Suspense } from 'react';
import ShopCatalog from '@/components/ShopCatalog';
import { slugifyCategory } from '@/lib/categoryUtils';
import { SettingsProvider } from '@/lib/useSettings';
import { compactPublicCatalogSnapshot, getPublicCatalogSnapshot, getPublicCategoriesSnapshot, getStorefrontSettingsSnapshot } from '@/lib/publicCatalogServer';
import type { SiteSettings } from '@/lib/types';
import type { Product, Category } from '@/components/shop/ShopTypes';

// Admin changes invalidate the data tags; six hours is the fallback only.
export const revalidate = 21600;

// Pre-render every current public category so a customer's first visit does not
// have to hydrate the full catalog inside the 10 ms Cloudflare Worker CPU budget.
export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  const snapshot = await getPublicCategoriesSnapshot();
  const seen = new Set<string>();
  const params: Array<{ slug: string }> = [];

  for (const category of snapshot.categories || []) {
    const label = category.title || category.name || category.id || category.slug || '';
    const slug = slugifyCategory(String(label));
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    params.push({ slug });
  }

  if (!params.length) {
    throw new Error('No public categories available for static category route generation.');
  }
  return params;
}

function humanizeCategory(value: string) {
  return decodeURIComponent(value || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase())
    .trim();
}

export async function generateMetadata(
  props: {
    params: Promise<{ slug: string }>;
  }
): Promise<Metadata> {
  const params = await props.params;
  const resolved = params;
  const rawSlug = decodeURIComponent(resolved.slug || '');
  const slug = slugifyCategory(rawSlug) || rawSlug;
  const category = humanizeCategory(slug);
  const title = category ? `${category} Online in Pakistan` : 'Shop Categories';
  const description = category
    ? `Shop ${category} at PrimeHubMall Pakistan. Explore retail prices, wholesale deals, new arrivals and nationwide delivery.`
    : 'Explore PrimeHubMall categories, retail products and wholesale deals in Pakistan.';

  return {
    title,
    description,
    alternates: { canonical: `/category/${encodeURIComponent(slug)}` },
    openGraph: {
      title: `${title} | PrimeHubMall`,
      description,
      url: `/category/${encodeURIComponent(slug)}`,
    },
  };
}

function CategoryLoadingState() {
  return (
    <main className="min-h-screen bg-[#F4F4F1] px-4 pb-28 pt-5" role="status" aria-label="Opening category">
      <div className="mx-auto max-w-6xl animate-pulse">
        <div className="h-12 rounded-2xl bg-white shadow-sm" />
        <div className="mt-4 flex gap-2 overflow-hidden">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="h-9 w-24 shrink-0 rounded-full bg-white shadow-sm" />
          ))}
        </div>
        <div className="mt-6 h-6 w-48 rounded-full bg-black/[0.08]" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <div key={index} className="rounded-2xl bg-white p-3 shadow-sm">
              <div className="aspect-square rounded-xl bg-black/[0.06]" />
              <div className="mt-3 h-3 w-4/5 rounded-full bg-black/[0.08]" />
              <div className="mt-2 h-3 w-1/2 rounded-full bg-black/[0.05]" />
            </div>
          ))}
        </div>
      </div>
      <span className="sr-only">Loading category products…</span>
    </main>
  );
}

async function SeededCategoryCatalog({ slug }: { slug: string }) {
  const [catalogResult, settingsResult] = await Promise.allSettled([
    getPublicCatalogSnapshot(),
    getStorefrontSettingsSnapshot(),
  ]);

  const catalog = catalogResult.status === 'fulfilled'
    ? compactPublicCatalogSnapshot(catalogResult.value)
    : { products: [], categories: [] };
  const initialSettings = settingsResult.status === 'fulfilled'
    ? settingsResult.value
    : {};

  return (
    <SettingsProvider initialSettings={initialSettings as Partial<SiteSettings>}>
      <ShopCatalog
        initialCategory={slug}
        initialProducts={catalog.products as Product[]}
        initialCategories={catalog.categories as Category[]}
      />
    </SettingsProvider>
  );
}

export default async function CategoryPage(
  props: {
    params: Promise<{ slug: string }>;
  }
) {
  const params = await props.params;
  const resolved = params;
  const rawSlug = decodeURIComponent(resolved.slug || '');
  const slug = slugifyCategory(rawSlug) || rawSlug;

  return (
    <Suspense fallback={<CategoryLoadingState />}>
      <SeededCategoryCatalog slug={slug} />
    </Suspense>
  );
}

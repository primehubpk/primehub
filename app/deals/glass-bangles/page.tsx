import type { Metadata } from 'next';
import Link from 'next/link';
import Header from '@/components/home/HomeHeader';
import GlassOffersLanding from '@/components/home/GlassOffersLanding';
import { resolveGlassOffers, isExclusiveGlassDealProduct } from '@/lib/glassOffers';
import {
  getPublicProductsSnapshot,
  getPublicCategoriesSnapshot,
  getStorefrontSettingsSnapshot,
} from '@/lib/publicCatalogServer';
import type { Product, Category } from '@/lib/types';
import '@/components/home/home.css';

export const revalidate = 600;
export const metadata: Metadata = {
  title: 'Glass Bangles Special Deals | PrimeHubMall',
  description: 'Explore the exclusive glass bangle deal boxes. See actual prices and savings before ordering.',
};

export default async function GlassBanglesDealsPage() {
  const [categoriesResult, settingsResult] = await Promise.allSettled([
    getPublicCategoriesSnapshot(),
    getStorefrontSettingsSnapshot(),
  ]);
  const categories = categoriesResult.status === 'fulfilled'
    ? categoriesResult.value.categories as Category[]
    : [];
  const settings = settingsResult.status === 'fulfilled' ? settingsResult.value : {};
  const config = resolveGlassOffers(settings.glassDealShowcase);
  const exclusiveItems = config.items.filter((item) => isExclusiveGlassDealProduct(item.productId));
  const productResults = await getPublicProductsSnapshot(exclusiveItems.map((item) => item.productId));
  const products = productResults.map((result) => result.product).filter(Boolean) as Product[];
  const availableIds = new Set(products.map((product) => String(product.id)));
  const exclusive = {
    ...config,
    items: exclusiveItems.filter((item) => availableIds.has(String(item.productId))),
  };

  return <><Header categories={categories}/>
    <main className="glass-offers-landing mx-auto min-h-screen max-w-6xl px-3 pt-4 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-2 text-xs text-black/50">
        <Link href="/">Home</Link><span>/</span><Link href="/deals">Mega Deals</Link><span>/</span><span>Glass Bangles Deals</span>
      </nav>
      <GlassOffersLanding products={products} categories={categories}
        config={exclusive} activePath="/deals/glass-bangles" headingOverride="Glass Bangles Deal Collection" />
    </main></>;
}

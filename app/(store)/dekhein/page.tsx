import type { Metadata } from 'next';
import PhotosPage from '@/components/store/PhotosPage';
import { inCategory } from '@/lib/catalog';
import { bestMix, mainCategories, shortName } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'PrimeHub: sab design ki photos', alternates: { canonical: '/dekhein' } };

export default async function Page() {
  const { cards, categories } = await getStore();
  const tags = mainCategories(categories).map((item) => ({ slug: item.slug, label: shortName(item), photo: item.photo || (cards.find((card) => card.stock > 0 && inCategory(card, item.slug))?.photo ?? '') }));
  return <PhotosPage first={bestMix(cards, categories, 20)} tags={tags} />;
}

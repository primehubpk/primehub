import type { Metadata } from 'next';
import Player from '@/components/store/Player';
import { bestMix, mainCategories, shortName } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Watch & Order', alternates: { canonical: '/dekhein' } };

export default async function Page() {
  const { cards, categories } = await getStore();
  return <Player first={bestMix(cards, categories, 16)} tags={mainCategories(categories).map((item) => ({ slug: item.slug, label: shortName(item) }))} />;
}

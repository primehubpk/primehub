import type { Metadata } from 'next';
import PhotosPage from '@/components/store/PhotosPage';
import { bestMix, kindTags, liveOf } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'PrimeHub: sab design ki photos', alternates: { canonical: '/dekhein' } };

export default async function Page() {
  const { cards, categories } = await getStore();
  const tags = kindTags(cards, categories);
  return <PhotosPage first={bestMix(cards, categories, 20)} tags={tags} total={liveOf(cards).length} />;
}

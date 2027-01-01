import type { Metadata } from 'next';
import Browse from '@/components/store/Browse';
import KindTags from '@/components/store/KindTags';
import { kindTags, liveOf } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Sab choorian aur jewellery', alternates: { canonical: '/shop' } };

export default async function ShopPage() {
  const { cards, categories } = await getStore();
  return (
    <>
      <KindTags tags={kindTags(cards, categories)} total={liveOf(cards).length} value={''} keep="kinds" className="mx-auto max-w-store pl-3 pt-3 md:px-8" />
      <h1 className="wrap heading mt-3 md:mt-6">Sab cheezein</h1>
      <Browse first={cards.slice(0, 24)} total={cards.length} searchable />
    </>
  );
}

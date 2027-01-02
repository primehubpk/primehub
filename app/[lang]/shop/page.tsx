import type { Metadata } from 'next';
import Browse from '@/components/store/Browse';
import KindTags from '@/components/store/KindTags';
import { type LangParams, pageT } from '@/lib/lang/server';
import { kindTags, liveOf } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Sab choorian aur jewellery', alternates: { canonical: '/shop' } };

export default async function ShopPage(props: LangParams) {
  const t = await pageT(props);
  const { cards, categories } = await getStore();
  return (
    <>
      <KindTags tags={kindTags(cards, categories)} total={liveOf(cards).length} value={''} keep="kinds" className="mx-auto max-w-store ps-3 pt-3 md:px-8" />
      <h1 className="wrap heading mt-3 md:mt-6">{t('Sab cheezein')}</h1>
      <Browse first={cards.slice(0, 24)} total={cards.length} searchable />
    </>
  );
}

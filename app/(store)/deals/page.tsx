import type { Metadata } from 'next';
import Browse from '@/components/store/Browse';
import Endless from '@/components/store/Endless';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Mega Deals', description: 'Choorian, kangan aur gift box kam qeemat par.', alternates: { canonical: '/deals' } };

export default async function DealsPage() {
  const { cards } = await getStore();
  const deals = cards.filter((card) => card.deal);
  return (
    <>
      <h1 className="wrap heading mt-4 md:mt-8">Mega Deals</h1>
      <Browse first={deals.slice(0, 24)} total={deals.length} dealsOnly />
      <Endless without={deals.map((card) => card.id)} />
    </>
  );
}

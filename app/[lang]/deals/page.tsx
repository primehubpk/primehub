import type { Metadata } from 'next';
import BoxPage from '@/components/store/BoxPage';
import { boxesOf } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'Trending deals box', description: 'Glass aur metal bangles ke deal box: aik box bhi order hota hai, poore Pakistan mein cash on delivery.', alternates: { canonical: '/deals' } };

export default async function DealsPage() {
  const { cards } = await getStore();
  return <BoxPage glass={boxesOf(cards, 'glass')} metal={boxesOf(cards, 'metal')} />;
}

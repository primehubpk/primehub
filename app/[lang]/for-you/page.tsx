import type { Metadata } from 'next';
import ForYouPage from '@/components/store/ForYouPage';
import { forYou } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 86400;
export const metadata: Metadata = { title: 'For You', alternates: { canonical: '/for-you' } };

export default async function Page() {
  const { cards } = await getStore();
  return <ForYouPage first={forYou(cards, { seen: [], searched: [] }, 24)} />;
}

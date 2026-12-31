import type { Metadata } from 'next';
import Player from '@/components/store/Player';
import { standGroups } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Dekhein aur chunein', description: 'Ek ek choori badi photo mein dekhein, wahin se size chunein aur cart mein dalein.', alternates: { canonical: '/dekhein' } };

export default async function DekheinPage() {
  const { cards, categories } = await getStore();
  return <Player groups={standGroups(cards, categories, 20, 10)} />;
}

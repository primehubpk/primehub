import type { Metadata } from 'next';
import Browse from '@/components/store/Browse';
import CategoryTags from '@/components/store/CategoryTags';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Sab choorian aur jewellery', alternates: { canonical: '/shop' } };

export default async function ShopPage() {
  const { cards, categories } = await getStore();
  return (
    <>
      <CategoryTags categories={categories} current="all" className="pt-3" />
      <h1 className="wrap heading mt-5 md:mt-8">Sab cheezein</h1>
      <Browse first={cards.slice(0, 24)} total={cards.length} searchable />
    </>
  );
}

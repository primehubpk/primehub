import type { Metadata } from 'next';
import Browse from '@/components/store/Browse';
import { mainCategories, shortName } from '@/lib/pick';
import { getStore } from '@/lib/store';

export const revalidate = 3600;
export const metadata: Metadata = { title: 'Sab choorian aur jewellery', alternates: { canonical: '/shop' } };

export default async function ShopPage() {
  const { cards, categories } = await getStore();
  return (
    <>
      <h1 className="wrap heading mt-6 md:mt-10">Sab cheezein</h1>
      <Browse first={cards.slice(0, 24)} total={cards.length} searchable tabs={mainCategories(categories).map((category) => ({ slug: category.slug, label: shortName(category) }))} />
    </>
  );
}

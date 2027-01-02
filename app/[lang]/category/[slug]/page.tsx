import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Browse from '@/components/store/Browse';
import Endless from '@/components/store/Endless';
import KindTags from '@/components/store/KindTags';
import { inCategory } from '@/lib/catalog';
import { pageT } from '@/lib/lang/server';
import { kindTags, liveOf } from '@/lib/pick';
import { getStore } from '@/lib/store';

type Props = { params: Promise<{ lang: string; slug: string }> };

export const revalidate = 86400;
export const generateStaticParams = () => [];

async function load(params: Props['params']) {
  const slug = decodeURIComponent((await params).slug).toLowerCase();
  const { cards, categories } = await getStore();
  return { category: categories.find((item) => item.slug === slug), categories, all: cards, cards: cards.filter((card) => inCategory(card, slug)) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, cards } = await load(params);
  if (!category) return {};
  return {
    title: category.title,
    description: `${category.title}: ${cards.length} designs, photo aur size ke saath. Poore Pakistan mein cash on delivery.`,
    alternates: { canonical: `/category/${category.slug}` },
    ...(cards[0] ? { openGraph: { images: [cards[0].photo] } } : {}),
  };
}

export default async function CategoryPage({ params }: Props) {
  const t = await pageT({ params });
  const { category, categories, all, cards } = await load(params);
  if (!category) notFound();
  return (
    <>
      <KindTags tags={kindTags(all, categories)} total={liveOf(all).length} value={category.slug} keep="kinds" className="mx-auto max-w-store ps-3 pt-3 md:px-8" />
      <h1 className="wrap heading mt-3 md:mt-6">{t(category.title)}</h1>
      <Browse first={cards.slice(0, 24)} total={cards.length} category={category.slug} />
      <Endless withoutCategory={category.slug} />
    </>
  );
}

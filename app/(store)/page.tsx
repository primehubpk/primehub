import Link from 'next/link';
import { Camera } from 'lucide-react';
import Rod from '@/components/rod/Rod';
import { CardRow, SeenRow } from '@/components/store/CardRow';
import Carousel from '@/components/store/Carousel';
import ColorRow from '@/components/store/ColorRow';
import Endless from '@/components/store/Endless';
import HomeStage from '@/components/store/HomeStage';
import OpenPhotoSearch from '@/components/store/OpenPhotoSearch';
import ProductCard from '@/components/store/ProductCard';
import Promises from '@/components/store/Promises';
import SizeFinder from '@/components/store/SizeFinder';
import SkillCard from '@/components/store/SkillCard';
import TopTags from '@/components/store/TopTags';
import { inCategory } from '@/lib/catalog';
import { COLORS, hasColor } from '@/lib/colors';
import { bestMix, coversOf, frameOf, mainCategories, shortName } from '@/lib/pick';
import { rodItems } from '@/lib/rod';
import { ALL_SIZES } from '@/lib/sizes';
import { getSkills } from '@/lib/skills';
import { getReviews, getStore, ratingOf } from '@/lib/store';
import { rupees, things } from '@/lib/text';
import type { Card, Category } from '@/lib/types';

export const revalidate = 3600;

const BUDGETS = [300, 500, 1000];

export default async function HomePage() {
  const [{ cards, categories, settings }, skills, reviews] = await Promise.all([getStore(), getSkills(), getReviews()]);
  const hanging = rodItems(cards);
  const covers = coversOf(cards, categories, hanging);
  const tags = mainCategories(categories).map((item) => ({ slug: item.slug, label: shortName(item), count: item.count, photo: item.photo || (cards.find((card) => card.stock > 0 && inCategory(card, item.slug))?.photo ?? '') }));
  const top = bestMix(cards, categories, 16);
  const live = cards.filter((card) => card.stock > 0);
  const deals = live.filter((card) => card.deal && card.was > 0).sort((a, b) => (b.was - b.price) / b.was - (a.was - a.price) / a.was).slice(0, 12);
  const fresh = live.slice(0, 10);
  // The biggest kinds get their own part of the page; nothing shown above is shown again there.
  const shown = new Set([...deals, ...fresh, ...top].map((card) => card.id));
  const parts = covers.flatMap((cover) => {
    const own = live.filter((card) => inCategory(card, cover.category.slug));
    const four = [...own.filter((card) => !shown.has(card.id)), ...own.filter((card) => shown.has(card.id))].slice(0, 4);
    return four.length === 4 ? [{ cover, four }] : [];
  }).slice(0, 6);
  const part = (from: number, to: number) => parts.slice(from, to).map(({ cover, four }) => <Kind key={cover.category.slug} category={cover.category} cards={four} />);
  const sizeCounts = Object.fromEntries(ALL_SIZES.map((size) => [size, cards.filter((card) => card.sizes.includes(size)).length]));

  const colorCounts = Object.fromEntries(COLORS.map((color) => [color.key, cards.filter((card) => hasColor(card, color.key)).length]));

  return (
    <>
      <h1 className="sr-only">PrimeHubMall: choorian aur jewellery, poore Pakistan mein cash on delivery</h1>
      <TopTags rating={ratingOf(reviews)} />
      {top.length > 0 && <HomeStage first={top} tags={tags.map(({ slug, label, photo }) => ({ slug, label, photo }))} total={live.length} />}
      {settings.rod && hanging.length > 4 && <div className="mt-8"><Rod items={hanging} tags={tags} /></div>}

      <Row id="deals" title="Mega Deals" href="/deals" cards={deals} />
      <Carousel covers={covers} />
      {part(0, 2)}
      <Row id="naya" title="Naya maal" href="/shop" cards={fresh} />

      <section aria-labelledby="photo" className="wrap mt-9 md:mt-16">
        <div className="flex flex-col gap-5 rounded-[28px] bg-mor-wash p-6 md:flex-row md:items-center md:justify-between md:p-10">
          <div>
            <h2 id="photo" className="heading">Photo hai? Dikha dein</h2>
            <p className="mt-1 max-w-lg text-ink/80">Pasand ki choori ki photo ya screenshot dalein, hum wohi ya us jaisi nikal denge.</p>
          </div>
          <OpenPhotoSearch className="btn-main shrink-0"><Camera size={20} aria-hidden="true" /> Photo se dhoondein</OpenPhotoSearch>
        </div>
      </section>

      {part(2, 4)}
      <SizeFinder counts={sizeCounts} />
      {part(4, 6)}

      <section aria-labelledby="rang" className="wrap mt-9 md:mt-16">
        <h2 id="rang" className="heading lined">Jore ke rang ki choori</h2>
        <ColorRow counts={colorCounts} />
      </section>

      <SeenRow />

      <section aria-labelledby="budget" className="wrap mt-9 md:mt-16">
        <h2 id="budget" className="heading lined">Budget ke hisaab se</h2>
        <ul className="mt-5 grid grid-cols-3 gap-2 md:gap-5">
          {BUDGETS.map((amount) => (
            <li key={amount}>
              <Link href={`/shop?max=${amount}`} className="flex h-full flex-col items-center rounded-2xl border border-line bg-white px-2 py-5 text-center transition-colors hover:border-mor md:py-8">
                <span className="font-display text-[1.6rem] leading-none tabular-nums md:text-4xl">{rupees(amount)}</span>
                <span className="mt-1 text-sm text-muted">tak, {things(cards.filter((card) => card.price <= amount).length)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {skills.length > 0 && (
        <section aria-labelledby="skills" className="mt-9 md:mt-16">
          <div className="wrap flex items-end justify-between gap-4">
            <h2 id="skills" className="heading lined">Prime Skills</h2>
            <Link href="/skills" className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">Sab dekhein</Link>
          </div>
          <ul className="no-bar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scroll-padding:16px] md:gap-6 md:px-[max(2rem,calc((100vw-1280px)/2+2rem))]">
            {skills.map((skill) => <li key={skill.id} className="w-[76vw] max-w-[340px] shrink-0 snap-start"><SkillCard skill={skill} whatsapp={settings.whatsapp} /></li>)}
          </ul>
        </section>
      )}
      <Promises address={settings.address} />
      <Endless />
    </>
  );
}

function Row({ id, title, href, cards }: { id: string; title: string; href: string; cards: Card[] }) {
  if (cards.length < 3) return null;
  return (
    <section aria-labelledby={id} className="wrap mt-9 md:mt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 id={id} className="heading lined">{title}</h2>
        <Link href={href} className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">Sab dekhein</Link>
      </div>
      <CardRow cards={cards} />
    </section>
  );
}

/** One kind: its name and four of its designs in level boxes. */
function Kind({ category, cards }: { category: Category; cards: Card[] }) {
  const frame = frameOf(cards);
  return (
    <section aria-labelledby={`c-${category.slug}`} className="wrap mt-9 md:mt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 id={`c-${category.slug}`} className="heading lined">{category.title}</h2>
        <Link href={`/category/${category.slug}`} className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">Sab dekhein</Link>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-5">
        {cards.map((card) => <li key={card.id}><ProductCard card={card} frame={frame} /></li>)}
      </ul>
    </section>
  );
}

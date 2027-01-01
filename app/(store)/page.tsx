import Link from 'next/link';
import Rod from '@/components/rod/Rod';
import { CardRow, SeenRow } from '@/components/store/CardRow';
import Carousel from '@/components/store/Carousel';
import ColorRow from '@/components/store/ColorRow';
import Endless from '@/components/store/Endless';
import HomeStage from '@/components/store/HomeStage';
import Promises from '@/components/store/Promises';
import SizeFinder from '@/components/store/SizeFinder';
import SkillCard from '@/components/store/SkillCard';
import TopTags from '@/components/store/TopTags';
import { COLORS, hasColor } from '@/lib/colors';
import { bestMix, coversOf, dealsOf, kindTags, liveOf } from '@/lib/pick';
import { rodItems } from '@/lib/rod';
import { ALL_SIZES } from '@/lib/sizes';
import { getSkills } from '@/lib/skills';
import { getReviews, getStore, ratingOf } from '@/lib/store';
import type { Card } from '@/lib/types';

export const revalidate = 3600;

export default async function HomePage() {
  const [{ cards, categories, settings }, skills, reviews] = await Promise.all([getStore(), getSkills(), getReviews()]);
  const hanging = rodItems(cards);
  const covers = coversOf(cards, categories, hanging);
  const tags = kindTags(cards, categories);
  const top = bestMix(cards, categories, 16);
  const live = liveOf(cards);
  const deals = dealsOf(cards).slice(0, 12);
  const fresh = live.slice(0, 10);
  const sizeCounts = Object.fromEntries(ALL_SIZES.map((size) => [size, cards.filter((card) => card.sizes.includes(size)).length]));

  const colorCounts = Object.fromEntries(COLORS.map((color) => [color.key, cards.filter((card) => hasColor(card, color.key)).length]));

  return (
    <>
      <h1 className="sr-only">PrimeHubMall: choorian aur jewellery, poore Pakistan mein cash on delivery</h1>
      <TopTags rating={ratingOf(reviews)} />
      {top.length > 0 && <HomeStage first={top} tags={tags} total={live.length} />}
      {settings.rod && hanging.length > 4 && <div className="mt-8"><Rod items={hanging} tags={tags} /></div>}

      <Row id="deals" title="Mega Deals" href="/deals" cards={deals} />
      <Carousel covers={covers} />
      <Row id="naya" title="Naya maal" href="/shop" cards={fresh} />

      <SizeFinder counts={sizeCounts} />

      <section aria-labelledby="rang" className="wrap mt-9 md:mt-16">
        <h2 id="rang" className="heading lined">Jore ke rang ki choori</h2>
        <ColorRow counts={colorCounts} />
      </section>

      <SeenRow />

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

function Row({ id, title, href, cards }: { id: 'deals' | 'naya'; title: string; href: string; cards: Card[] }) {
  if (cards.length < 3) return null;
  return (
    <section aria-labelledby={id} className="wrap mt-9 md:mt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 id={id} className="heading lined">{title}</h2>
        <Link href={href} className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">Sab dekhein</Link>
      </div>
      <CardRow name={id} all={id} cards={cards} />
    </section>
  );
}

import Link from 'next/link';
import Rod from '@/components/rod/Rod';
import { NewRow } from '@/components/store/CardRow';
import CategoryRow from '@/components/store/CategoryRow';
import DealBoxes from '@/components/store/DealBoxes';
import Endless from '@/components/store/Endless';
import ForYou from '@/components/store/ForYou';
import HomeStage from '@/components/store/HomeStage';
import Promises from '@/components/store/Promises';
import SizeFinder from '@/components/store/SizeFinder';
import SkillCard from '@/components/store/SkillCard';
import TopTags from '@/components/store/TopTags';
import { bestMix, boxesOf, forYou, kindTags, liveOf, similarTo } from '@/lib/pick';
import { rodItems } from '@/lib/rod';
import { ALL_SIZES } from '@/lib/sizes';
import { getSkills } from '@/lib/skills';
import { getReviews, getStore, ratingOf } from '@/lib/store';
import { type LangParams, pageT } from '@/lib/lang/server';

export const revalidate = 86400;

export default async function HomePage(props: LangParams) {
  const t = await pageT(props);
  const [{ cards, categories, settings }, skills, reviews] = await Promise.all([getStore(), getSkills(), getReviews()]);
  const hanging = rodItems(cards);
  const tags = kindTags(cards, categories);
  const top = bestMix(cards, categories, 16);
  const live = liveOf(cards);
  const glass = boxesOf(cards, 'glass'), metal = boxesOf(cards, 'metal');
  const fresh = live.slice(0, 10);
  const sizeCounts = Object.fromEntries(ALL_SIZES.map((size) => [size, cards.filter((card) => card.sizes.includes(size)).length]));

  return (
    <>
      <h1 className="sr-only">{t('PrimeHubMall: choorian aur jewellery, poore Pakistan mein cash on delivery')}</h1>
      <TopTags rating={ratingOf(reviews)} />
      {top.length > 0 && <HomeStage first={top} like={similarTo(cards, top[0], 14)} tags={tags} total={live.length} />}
      {settings.rod && hanging.length > 4 && <div className="mt-8"><Rod items={hanging} tags={tags} /></div>}

      {glass.length + metal.length > 2 && <DealBoxes first={{ glass: glass.slice(0, 8), metal: metal.slice(0, 8) }} counts={{ glass: glass.length, metal: metal.length }} />}
      <section aria-labelledby="categories" className="wrap mt-9 md:mt-16">
        <h2 id="categories" className="heading lined">{t('Categories')}</h2>
        <CategoryRow tags={tags} total={live.length} />
      </section>
      <ForYou first={forYou(cards, { seen: [], searched: [] }, 12)} />
      <section aria-labelledby="naya" className="wrap mt-9 md:mt-16">
        <div className="flex items-end justify-between gap-4">
          <h2 id="naya" className="heading lined">{t('Naya maal')}</h2>
          <Link href="/shop" className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">{t('Sab dekhein')}</Link>
        </div>
        <NewRow cards={fresh} />
      </section>

      <SizeFinder counts={sizeCounts} />

      {skills.length > 0 && (
        <section aria-labelledby="skills" className="mt-9 md:mt-16">
          <div className="wrap flex items-end justify-between gap-4">
            <h2 id="skills" className="heading lined">{t('Prime Skills')}</h2>
            <Link href="/skills" className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">{t('Sab dekhein')}</Link>
          </div>
          <ul className="no-bar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scroll-padding:16px] md:gap-6 md:px-[max(2rem,calc((100vw-1280px)/2+2rem))]">
            {skills.map((skill) => <li key={skill.id} className="w-[76vw] max-w-[340px] shrink-0 snap-start"><SkillCard skill={skill} whatsapp={settings.whatsapp} /></li>)}
          </ul>
        </section>
      )}
      <Promises address={settings.address} />
      <Endless onlyAll />
    </>
  );
}

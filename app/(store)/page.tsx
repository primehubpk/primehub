import Link from 'next/link';
import { Camera } from 'lucide-react';
import Stand from '@/components/stand/Stand';
import BangleMeter from '@/components/store/BangleMeter';
import { SeenRow } from '@/components/store/CardRow';
import ColorRow from '@/components/store/ColorRow';
import OpenPhotoSearch from '@/components/store/OpenPhotoSearch';
import Photo from '@/components/store/Photo';
import ProductCard, { Wall } from '@/components/store/ProductCard';
import SizeFinder from '@/components/store/SizeFinder';
import SkillCard from '@/components/store/SkillCard';
import { inCategory } from '@/lib/catalog';
import { COLORS, hasColor } from '@/lib/colors';
import { mainCategories, standGroups } from '@/lib/pick';
import { ALL_SIZES } from '@/lib/sizes';
import { getSkills } from '@/lib/skills';
import { getStore } from '@/lib/store';
import { rupees, things } from '@/lib/text';
import type { Card, Category } from '@/lib/types';

export const revalidate = 3600;

const BUDGETS = [300, 500, 1000];

export default async function HomePage() {
  const [{ cards, categories, settings }, skills] = await Promise.all([getStore(), getSkills()]);
  const main = mainCategories(categories).slice(0, 8);
  const deals = cards.filter((card) => card.deal && card.stock > 0).sort((a, b) => (b.was - b.price) / b.was - (a.was - a.price) / a.was).slice(0, 12);
  const fresh = cards.filter((card) => card.stock > 0).slice(0, 12);
  const sizeCounts = Object.fromEntries(ALL_SIZES.map((size) => [size, cards.filter((card) => card.sizes.includes(size)).length]));

  const colorCounts = Object.fromEntries(COLORS.map((color) => [color.key, cards.filter((card) => hasColor(card, color.key)).length]));

  return (
    <>
      <h1 className="sr-only">PrimeHubMall: choorian aur jewellery, poore Pakistan mein cash on delivery</h1>
      {cards.length > 0 && <Stand groups={standGroups(cards, categories)} />}

      <section aria-label="Delivery" className="border-b border-line bg-white">
        <div className="wrap flex flex-col gap-3 py-4 md:flex-row md:items-center md:justify-between">
          <BangleMeter pieces={0} rule={settings.delivery} />
          <p className="text-[.95rem] md:text-right"><strong>Paise cheez milne par.</strong> <span className="text-muted">Toot jaye to unboxing video par badal kar dete hain.</span></p>
        </div>
      </section>

      {main.length > 0 && (
        <section aria-labelledby="kya" className="wrap mt-12 md:mt-20">
          <h2 id="kya" className="heading">Kya dhoond rahi hain?</h2>
          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 md:grid-cols-4 md:gap-x-6 md:gap-y-10">
            {main.map((category) => <CategoryTile key={category.slug} category={category} cards={cards} />)}
          </ul>
        </section>
      )}

      <section aria-labelledby="rang" className="wrap mt-14 md:mt-24">
        <h2 id="rang" className="heading">Jore ke rang ki choori</h2>
        <ColorRow counts={colorCounts} />
      </section>

      {deals.length > 0 && (
        <section aria-labelledby="deals" className="on-plum mt-14 bg-plum py-10 text-white md:mt-24 md:py-16">
          <div className="wrap flex items-end justify-between gap-4">
            <h2 id="deals" className="heading">Mega Deals</h2>
            <Link href="/deals" className="shrink-0 py-2 font-bold underline decoration-gold decoration-2 underline-offset-4">Sab deals</Link>
          </div>
          <ul className="no-bar mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 [scroll-padding:16px] md:gap-5 md:px-[max(2rem,calc((100vw-1280px)/2+2rem))]">
            {deals.map((card) => <li key={card.id} className="deal-card w-[62vw] max-w-[250px] shrink-0 snap-start self-start rounded-2xl bg-white p-2.5 text-ink"><ProductCard card={card} /></li>)}
          </ul>
        </section>
      )}

      <SizeFinder counts={sizeCounts} />

      {fresh.length > 0 && (
        <section aria-labelledby="naya" className="wrap mt-16 md:mt-24">
          <div className="flex items-end justify-between gap-4">
            <h2 id="naya" className="heading">Naya maal</h2>
            <Link href="/shop" className="shrink-0 py-2 font-bold text-rani underline underline-offset-4">Sab dekhein</Link>
          </div>
          <div className="mt-5"><Wall cards={fresh} /></div>
        </section>
      )}

      <SeenRow />

      <section aria-labelledby="budget" className="wrap mt-14 md:mt-24">
        <h2 id="budget" className="heading">Budget ke hisaab se</h2>
        <ul className="mt-5 grid grid-cols-3 gap-2 md:gap-5">
          {BUDGETS.map((amount) => (
            <li key={amount}>
              <Link href={`/shop?max=${amount}`} className="flex h-full flex-col items-center rounded-2xl border border-line bg-white px-2 py-5 text-center transition-colors hover:border-rani md:py-8">
                <span className="font-display text-xl tabular-nums md:text-3xl">{rupees(amount)}</span>
                <span className="mt-1 text-sm text-muted">tak, {things(cards.filter((card) => card.price <= amount).length)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="photo" className="wrap mt-14 md:mt-24">
        <div className="flex flex-col gap-5 rounded-2xl bg-rani-wash p-6 md:flex-row md:items-center md:justify-between md:p-10">
          <div>
            <h2 id="photo" className="heading">Photo hai? Dikha dein</h2>
            <p className="mt-1 max-w-lg text-ink/80">Pasand ki choori ki photo ya screenshot dalein, hum wohi ya us jaisi nikal denge.</p>
          </div>
          <OpenPhotoSearch className="btn-rani shrink-0"><Camera size={20} aria-hidden="true" /> Photo se dhoondein</OpenPhotoSearch>
        </div>
      </section>

      {skills.length > 0 && (
        <section aria-labelledby="skills" className="mt-14 md:mt-24">
          <div className="wrap flex items-end justify-between gap-4">
            <h2 id="skills" className="heading">Prime Skills</h2>
            <Link href="/skills" className="shrink-0 py-2 font-bold text-rani underline underline-offset-4">Sab dekhein</Link>
          </div>
          <ul className="no-bar mt-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [scroll-padding:16px] md:gap-6 md:px-[max(2rem,calc((100vw-1280px)/2+2rem))]">
            {skills.map((skill) => <li key={skill.id} className="w-[76vw] max-w-[340px] shrink-0 snap-start"><SkillCard skill={skill} whatsapp={settings.whatsapp} /></li>)}
          </ul>
        </section>
      )}
    </>
  );
}

function CategoryTile({ category, cards }: { category: Category; cards: Card[] }) {
  const own = cards.filter((card) => inCategory(card, category.slug) && card.stock > 0);
  // A square photo fills the tile completely, so nothing is cut and nothing is blank.
  const cover = own.find((card) => card.ratio > 0.96 && card.ratio < 1.04) ?? own[0];
  return (
    <li>
      <Link href={`/category/${category.slug}`} className="group block">
        <span className="block overflow-hidden rounded-2xl"><Photo src={category.photo || cover?.photo || ''} alt="" ratio={1} className="transition-transform duration-500 group-hover:scale-[1.03]" /></span>
        <span className="mt-2.5 block font-display text-[1.15rem] leading-tight md:text-2xl">{category.title}</span>
        <span className="text-sm text-muted">{things(category.count)}</span>
      </Link>
    </li>
  );
}

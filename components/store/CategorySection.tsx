import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { rupees } from '@/lib/text';
import type { Cover } from '@/lib/pick';
import type { Card } from '@/lib/types';
import Photo from './Photo';
import ProductCard from './ProductCard';

/** Grounds of the banners in turn: dark and light follow each other, so the page keeps its rhythm. */
const LOOKS = [
  { ground: 'bg-[radial-gradient(120%_140%_at_80%_20%,#1F4F4B,#0E2826)] text-white', ring: 'text-genda', button: 'bg-white text-ink' },
  { ground: 'bg-[radial-gradient(120%_140%_at_80%_20%,#FFF7F4,#F9D9D5)] text-ink', ring: 'text-gulabi', button: 'bg-ink text-white' },
  { ground: 'bg-[radial-gradient(120%_140%_at_80%_20%,#B02B4D,#6B1230)] text-white', ring: 'text-genda', button: 'bg-white text-ink' },
  { ground: 'bg-[radial-gradient(120%_140%_at_80%_20%,#F1FAF7,#C7E5DD)] text-ink', ring: 'text-mor', button: 'bg-ink text-white' },
  { ground: 'bg-[radial-gradient(120%_140%_at_80%_20%,#FFF8EA,#F6DDAE)] text-ink', ring: 'text-gulabi', button: 'bg-ink text-white' },
];

/** The line on a banner; a kind without one shows its own name. */
const LINES: Record<string, string> = {
  'metal-bangles': 'Metal ki chamak', 'glass-bangles': 'Kaanch ki khanak', 'jewellery-collection': 'Poora singhar ek jagah',
  'kids-metal-bangles': 'Nanhi kalaiyon ke liye', 'kids-bangles': 'Chhoti pari, bare rang', 'stainless-steel-bangles': 'Steel ka naya andaz',
  'ph-metal-deals': 'Metal choorian, poora box', 'plastic-deal-box': 'Halki phulki choorian', 'bridal-collection': 'Dulhan ki kalai', 'bridal-mehendi': 'Mehndi ki raat',
};

/** One kind on the home page: a banner made of its own pieces, then four of its designs. */
export default function CategorySection({ cover, cards, index }: { cover: Cover; cards: Card[]; index: number }) {
  const { category, cutouts, photos, from } = cover;
  const look = LOOKS[index % LOOKS.length];
  const href = `/category/${category.slug}`;
  const pair = cutouts.length > 1;
  return (
    <section aria-labelledby={`c-${category.slug}`} className="mt-12 md:mt-20">
      <Link href={href} tabIndex={-1} aria-hidden="true" className={`group relative block overflow-hidden ${look.ground}`}>
        <svg viewBox="0 0 200 200" className={`pointer-events-none absolute -right-10 top-1/2 h-[170%] -translate-y-1/2 opacity-35 md:right-[6%] ${look.ring}`} fill="none" stroke="currentColor">
          <circle cx="100" cy="100" r="98" strokeWidth=".7" /><circle cx="100" cy="100" r="92" strokeWidth=".4" strokeDasharray="1.5 3" /><circle cx="100" cy="100" r="74" strokeWidth=".5" />
        </svg>
        <div className="wrap relative flex h-[212px] items-stretch justify-between gap-3 md:h-[340px]">
          <div className="flex w-[46%] flex-col items-start justify-center md:w-[40%]">
            <p className="font-display text-[1.95rem] leading-[.98] [text-wrap:balance] md:text-[3.6rem]">{LINES[category.slug] ?? category.title}</p>
            <p className="mt-2 text-sm font-semibold opacity-85 md:text-lg">{rupees(from)} se shuru</p>
            <span className={`mt-3.5 inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-4 text-sm font-bold md:mt-6 md:min-h-[46px] md:px-6 md:text-base ${look.button}`}>{category.count} design <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" /></span>
          </div>
          <div className="relative flex w-[54%] items-start justify-center gap-2 md:gap-8">
            {cutouts.length > 0
              ? cutouts.slice(0, 2).map((art, k) => (
                // eslint-disable-next-line @next/next/no-img-element -- ready-made small webp
                <img key={art} src={`/rod/${art}-front.webp`} alt="" loading="lazy" draggable={false} className={`min-w-0 object-contain object-top drop-shadow-[0_18px_16px_rgba(0,0,0,.28)] ${pair ? (k ? 'h-[66%] w-[44%]' : 'h-[88%] w-[56%]') : 'h-[90%] w-[92%]'}`} />
              ))
              : (
                <span className="flex h-full w-full items-center justify-center">
                  {photos.slice(0, 2).map((card, k) => (
                    <span key={card.id} className={`fit h-[78%] min-w-0 flex-1 ${k ? '-ml-6 translate-y-2 rotate-[5deg]' : 'z-10 -rotate-[4deg]'}`}>
                      <Photo src={card.photo} alt="" ratio={card.ratio} className="rounded-[16px] !bg-white shadow-[0_16px_28px_-12px_rgba(0,0,0,.5)] ring-4 ring-white" />
                    </span>
                  ))}
                </span>
              )}
          </div>
        </div>
      </Link>
      <div className="wrap mt-7 md:mt-10">
        <div className="flex items-end justify-between gap-4">
          <h2 id={`c-${category.slug}`} className="heading lined">{category.title}</h2>
          <Link href={href} className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">Sab dekhein</Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 items-start gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-5">
          {cards.map((card) => <li key={card.id}><ProductCard card={card} /></li>)}
        </ul>
      </div>
    </section>
  );
}

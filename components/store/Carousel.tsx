'use client';

import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Cover } from '@/lib/pick';
import { rupees } from '@/lib/text';
import Photo from './Photo';

const LOOKS = [
  { ground: 'bg-[radial-gradient(120%_100%_at_50%_0%,#23605A,#0B201F)] text-white', ring: 'text-genda', button: 'bg-genda text-ink' },
  { ground: 'bg-[radial-gradient(120%_100%_at_50%_0%,#FFF9F6,#F7CFCB)] text-ink', ring: 'text-gulabi', button: 'bg-ink text-white' },
  { ground: 'bg-[radial-gradient(120%_100%_at_50%_0%,#C0365B,#5D0E28)] text-white', ring: 'text-genda', button: 'bg-white text-ink' },
  { ground: 'bg-[radial-gradient(120%_100%_at_50%_0%,#F7FCFA,#B9DDD3)] text-ink', ring: 'text-mor', button: 'bg-ink text-white' },
  { ground: 'bg-[radial-gradient(120%_100%_at_50%_0%,#FFFBF1,#F3D08D)] text-ink', ring: 'text-gulabi', button: 'bg-ink text-white' },
  { ground: 'bg-[radial-gradient(120%_100%_at_50%_0%,#5A4A86,#1E1638)] text-white', ring: 'text-genda', button: 'bg-white text-ink' },
];

/** The line on a card; a kind without one shows its own name. */
const LINES: Record<string, string> = {
  'metal-bangles': 'Metal ki chamak', 'glass-bangles': 'Kaanch ki khanak', 'jewellery-collection': 'Poora singhar ek jagah',
  'kids-metal-bangles': 'Nanhi kalaiyon ke liye', 'kids-bangles': 'Chhoti pari, bare rang', 'stainless-steel-bangles': 'Steel ka naya andaz',
  'ph-metal-deals': 'Metal choorian, poora box', 'plastic-deal-box': 'Halki phulki choorian', 'bridal-collection': 'Dulhan ki kalai', 'bridal-mehendi': 'Mehndi ki raat',
  'bangles-storage-boxs': 'Choorion ka apna ghar', 'kids-deal-box': 'Bachi ka tohfa',
};
const REST = 4200;

/**
 * Every kind on a card of its own, moving on by itself like the cards of an ad. Its bangles hang
 * from a cord and swing when their card comes to the middle. A finger on it stops the moving.
 */
export default function Carousel({ covers }: { covers: Cover[] }) {
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const quiet = useRef(0);
  const count = covers.length;

  const go = (index: number) => {
    const node = list.current, card = node?.children[index] as HTMLElement | undefined;
    if (node && card) node.scrollTo({ left: card.offsetLeft - (node.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
  };
  const onScroll = () => {
    const node = list.current;
    if (!node) return;
    const middle = node.scrollLeft + node.clientWidth / 2;
    const cards = [...node.children] as HTMLElement[];
    const gap = (card: HTMLElement) => Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle);
    setAt(cards.reduce((best, card, index) => (gap(card) < gap(cards[best]) ? index : best), 0));
  };

  useEffect(() => {
    const node = list.current;
    if (!node || count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let inView = false;
    const watch = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }, { threshold: 0.4 });
    watch.observe(node);
    const timer = setInterval(() => { if (inView && !document.hidden && Date.now() > quiet.current) go((at + 1) % count); }, REST);
    return () => { watch.disconnect(); clearInterval(timer); };
  }, [at, count]);

  const hush = () => { quiet.current = Date.now() + 9000; };
  return (
    <section aria-label="Har qism ki jhalak" aria-roledescription="carousel" className="mt-8 md:mt-14">
      <ul ref={list} onScroll={onScroll} onPointerDown={hush} onTouchMove={hush} onWheel={hush} className="no-bar flex snap-x snap-mandatory gap-3 overflow-x-auto px-[8vw] md:gap-6 md:px-[max(2rem,calc((100vw-1216px)/2))]">
        {covers.map(({ category, cutouts, photos, from }, index) => {
          const look = LOOKS[index % LOOKS.length];
          return (
            <li key={category.slug} aria-label={`${index + 1} / ${count}`} className="w-[84vw] max-w-[380px] shrink-0 snap-center">
              <Link href={`/category/${category.slug}`} className={`relative block h-[390px] overflow-hidden rounded-[30px] transition-transform duration-500 md:h-[430px] ${look.ground} ${index === at ? '' : 'max-md:scale-[.95]'}`}>
                <svg viewBox="0 0 200 200" className={`pointer-events-none absolute left-1/2 top-[-4%] w-[118%] -translate-x-1/2 opacity-35 ${look.ring}`} fill="none" stroke="currentColor" aria-hidden="true">
                  <circle cx="100" cy="100" r="98" strokeWidth=".7" /><circle cx="100" cy="100" r="92" strokeWidth=".4" strokeDasharray="1.5 3" /><circle cx="100" cy="100" r="76" strokeWidth=".5" />
                </svg>
                <span aria-hidden="true" className="absolute inset-x-0 top-0 flex h-[238px] justify-center gap-3 px-5 md:h-[272px]">
                  {(cutouts.length ? cutouts.slice(0, 2) : photos.slice(0, 2)).map((piece, k, all) => (
                    <span key={typeof piece === 'string' ? piece : piece.id} className={`flex h-full min-w-0 flex-col items-center ${all.length > 1 ? (k ? 'w-[40%]' : 'w-[54%]') : 'w-[80%]'} ${index === at ? 'swing' : ''}`} style={{ animationDelay: `${k * 110}ms` }}>
                      <span className={`w-px shrink-0 bg-current opacity-50 ${k ? 'h-9' : 'h-4'}`} />
                      {typeof piece === 'string'
                        // eslint-disable-next-line @next/next/no-img-element -- ready-made small webp
                        ? <img src={`/rod/${piece}-front.webp`} alt="" loading="lazy" draggable={false} className={`min-h-0 w-full flex-1 object-contain object-top drop-shadow-[0_18px_16px_rgba(0,0,0,.3)] ${k ? 'max-h-[62%]' : ''}`} />
                        : <span className={`fit w-full !place-items-start !justify-items-center ${k ? 'h-[58%]' : 'h-[84%]'}`}><Photo src={piece.photo} alt="" ratio={piece.ratio} className="rounded-[18px] !bg-white shadow-[0_18px_30px_-12px_rgba(0,0,0,.55)] ring-4 ring-white" /></span>}
                    </span>
                  ))}
                </span>
                <span className="absolute inset-x-0 bottom-0 flex flex-col items-start p-5">
                  <span className="font-display text-[2.15rem] leading-[.98] [text-wrap:balance]">{LINES[category.slug] ?? category.title}</span>
                  <span className="mt-3 flex w-full items-center justify-between gap-3">
                    <span className="text-[.95rem] font-semibold opacity-90">{rupees(from)} se shuru</span>
                    <span className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full px-4 text-[.92rem] font-bold ${look.button}`}>{category.count} design <ArrowRight size={16} aria-hidden="true" /></span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex justify-center">
        {covers.map(({ category }, index) => (
          <button key={category.slug} type="button" aria-label={category.title} aria-current={index === at} onClick={() => { hush(); go(index); }} className="grid h-7 w-5 place-items-center"><span className={`h-1.5 rounded-full transition-all ${index === at ? 'w-5 bg-gulabi' : 'w-1.5 bg-ink/25'}`} /></button>
        ))}
      </div>
    </section>
  );
}

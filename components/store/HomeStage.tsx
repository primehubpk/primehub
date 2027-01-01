'use client';

import { ArrowUpRight, ChevronLeft, ChevronRight, MessageCircleQuestion, Share2 } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { inCategory } from '@/lib/catalog';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { plainName } from '@/lib/details';
import { mixed } from '@/lib/pick';
import { shareDesign } from '@/lib/share';
import type { Card } from '@/lib/types';
import { openDesign, useUi } from '@/lib/ui';
import DesignNo from './DesignNo';
import Heart from './Heart';
import KindTags, { type Tag } from './KindTags';
import Photo from './Photo';
import Price from './Price';

const round = 'grid size-10 place-items-center rounded-full bg-white/90 text-ink shadow-[0_3px_12px_-3px_rgba(30,10,5,.5)]';

/**
 * The top of the home page: one design fills the screen. A finger walks through every design of the
 * shop, or of the kind chosen on the photo; a tap opens the design's card with everything to order it.
 */
export default function HomeStage({ first, tags, total }: { first: Card[]; tags: Tag[]; total: number }) {
  const [tag, setTag] = useKept('kind', '');
  const [at, setAt] = useKept('at', 0);
  const [all, setAll] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const strip = useRef<HTMLUListElement>(null);

  const list = useMemo(() => {
    if (!all) return first;
    const live = all.filter((card) => card.stock > 0);
    if (tag) return live.filter((card) => inCategory(card, tag));
    const head = new Set(first.map((card) => card.id));
    return [...first, ...mixed(live.filter((card) => !head.has(card.id)))];
  }, [all, first, tag]);
  const now = list[Math.min(at, list.length - 1)];
  const count = all ? list.length : total;

  const load = () => { if (!all) void loadCards().then(setAll).catch(() => undefined); };
  const jump = (index: number, smooth = false) => {
    const node = strip.current;
    node?.scrollTo({ left: index * node.clientWidth, behavior: smooth ? 'smooth' : 'instant' });
    if (!smooth) setAt(index);
  };
  const step = (by: 1 | -1) => {
    load();
    const next = at + by;
    if (next < 0 || next >= list.length) jump((next + list.length) % list.length); else jump(next, true);
  };
  const choose = async (slug: string) => {
    if (slug && !all) { const cards = await loadCards().catch(() => null); if (!cards) return; setAll(cards); }
    setTag(slug);
    jump(0);
  };

  // Coming back, the same design stands there again.
  const start = useRef(at);
  useLayoutEffect(() => { if (start.current) { const node = strip.current; node?.scrollTo({ left: start.current * node.clientWidth, behavior: 'instant' }); } }, []);
  // The card opened before the whole list was here gets it too.
  useEffect(() => {
    const open = useUi.getState().details;
    if (open && open.among === first && list !== first) useUi.setState({ details: { ...open, among: list } });
  }, [list, first]);

  const show = (card: Card) => { load(); openDesign(card, list, (next) => { const index = list.findIndex((item) => item.id === next.id); if (index >= 0) jump(index); }); };
  const onScroll = (event: React.UIEvent<HTMLUListElement>) => {
    const index = Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth));
    if (index !== at && index < list.length) setAt(index);
  };
  if (!now) return null;

  return (
    <section aria-label="Design dekhein aur order karein" className="relative mx-2 mt-2.5 h-[calc(100svh-238px)] max-h-[680px] min-h-[400px] overflow-hidden rounded-[28px] bg-blush shadow-[0_18px_40px_-22px_rgba(80,35,20,.55)] md:mx-auto md:h-[620px] md:max-w-[1216px]">
      <ul ref={strip} aria-label="Sab design" onScroll={onScroll} onPointerDown={load} className="no-bar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
        {list.map((card, index) => (
          <li key={card.id} aria-hidden={index !== at} className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden">
            {Math.abs(index - at) < 3 && (
              <button type="button" onClick={() => show(card)} aria-label={`Kholein: ${card.title}`} tabIndex={index === at ? 0 : -1} className="absolute inset-0 block w-full cursor-pointer">
                {/* eslint-disable-next-line @next/next/no-img-element -- the same ready-made file, only as a soft ground */}
                <img src={card.photo} alt="" aria-hidden="true" decoding="async" draggable={false} className="absolute inset-0 size-full scale-125 object-cover opacity-60 blur-2xl" />
                <span className="fit absolute inset-x-0 bottom-[70px] top-0 [grid-template-rows:5fr_auto_1fr] [&>*]:row-start-2"><Photo src={card.photo} alt={card.title} ratio={card.ratio} eager={index <= at + 1} className="!bg-transparent" /></span>
              </button>
            )}
          </li>
        ))}
      </ul>

      <div className="absolute left-2.5 right-0 top-2.5 flex"><KindTags tags={tags} value={tag} onChange={(slug) => void choose(slug)} small keep="home-kinds" /></div>
      <DesignNo id={now.id} className="left-3 top-[62px]" />

      <button type="button" onClick={() => step(-1)} aria-label="Pichla design" className={`${round} absolute left-2 top-[34%]`}><ChevronLeft size={23} aria-hidden="true" /></button>
      <button type="button" onClick={() => step(1)} aria-label="Agla design" className={`${round} absolute right-2 top-[34%]`}><ChevronRight size={23} aria-hidden="true" /></button>
      <div className="absolute bottom-[80px] right-2 flex flex-col gap-1.5">
        <Heart id={now.id} title={now.title} className={`${round} !size-10`} />
        <button type="button" onClick={() => useUi.setState({ asking: now })} aria-label="Sawal poochein" className={round}><MessageCircleQuestion size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => void shareDesign(now)} aria-label="Dost ko bhejein" className={round}><Share2 size={18} aria-hidden="true" /></button>
      </div>
      <p className="absolute bottom-[80px] left-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-bold tabular-nums leading-none text-white">{at + 1} / {count}</p>

      <button type="button" onClick={() => show(now)} className="absolute inset-x-0 bottom-0 flex h-[70px] items-center gap-3 bg-white/95 pl-4 pr-2.5 text-left backdrop-blur md:pl-6 md:pr-4">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[.86rem] font-semibold leading-[1.15] md:text-base">{plainName(now.title)}</span>
          <Price price={now.price} was={now.was} />
        </span>
        <span className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-full bg-night pl-4 pr-3.5 text-[.95rem] font-bold text-white">Order karein <ArrowUpRight size={18} className="text-genda" aria-hidden="true" /></span>
      </button>
    </section>
  );
}

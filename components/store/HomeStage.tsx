'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { inCategory } from '@/lib/catalog';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { mixed } from '@/lib/pick';
import type { Card } from '@/lib/types';
import { openDesign, useUi } from '@/lib/ui';
import DesignNo from './DesignNo';
import DetailTag from './DetailTag';
import Framed from './Framed';
import KindTags, { type Tag } from './KindTags';

const round = 'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[0_3px_12px_-3px_rgba(30,10,5,.5)]';

/**
 * The top of the home page: one design fills the screen. A finger walks through every design of the
 * shop, or of the kind chosen above it. Only the arrows and the black detail tag lie on the photo; a
 * tap opens it large with its variants.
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
    <section aria-label="Design dekhein" className="mx-2 mt-2.5 md:mx-auto md:max-w-[1216px]">
      <KindTags tags={tags} value={tag} total={total} onChange={(slug) => void choose(slug)} keep="home-kinds" className="-mr-2" />
      <div className="relative mt-2 h-[calc(100svh-298px)] max-h-[680px] min-h-[340px] overflow-hidden rounded-[28px] bg-blush shadow-[0_18px_40px_-22px_rgba(80,35,20,.55)] md:h-[620px]">
        <ul ref={strip} aria-label="Sab design" onScroll={onScroll} onPointerDown={load} className="no-bar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain">
          {list.map((card, index) => (
            <li key={card.id} aria-hidden={index !== at} className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden">
              {Math.abs(index - at) < 3 && (
                <button type="button" onClick={() => show(card)} aria-label={`Kholein: ${card.title}`} tabIndex={index === at ? 0 : -1} className="absolute inset-0 block w-full cursor-pointer"><Framed src={card.photo} alt={card.title} ratio={card.ratio} fill eager={index <= at + 1} /></button>
              )}
            </li>
          ))}
        </ul>
        <DesignNo id={now.id} className="bottom-3 left-3" />
        <button type="button" onClick={() => step(-1)} aria-label="Pichla design" className={`${round} left-2`}><ChevronLeft size={23} aria-hidden="true" /></button>
        <button type="button" onClick={() => step(1)} aria-label="Agla design" className={`${round} right-2`}><ChevronRight size={23} aria-hidden="true" /></button>
        <DetailTag key={now.id} card={now} />
      </div>
    </section>
  );
}

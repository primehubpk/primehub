'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { inCategory } from '@/lib/catalog';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { mixed, similarTo } from '@/lib/pick';
import type { Card, Photo as Shot } from '@/lib/types';
import { openOrder } from '@/lib/ui';
import DesignNo from './DesignNo';
import DetailTag from './DetailTag';
import Framed from './Framed';
import KindTags, { type Tag } from './KindTags';
import Photo from './Photo';
import { useT } from './Lang';

const thumb = 'block size-[56px] overflow-hidden rounded-[13px] bg-white ring-2 ring-inset md:size-[82px]';
const round = 'absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[0_3px_12px_-3px_rgba(30,10,5,.5)]';

/** How many small pictures stand in the line under the photo. */
const SMALL = 14;

/**
 * The top of the home page: one design fills the screen, and under it in the same screen stand small
 * pictures of its variants and of designs like it. A finger walks through every design of the shop,
 * or of the kind chosen above it. A tap on the photo opens the design.
 */
export default function HomeStage({ first, like, tags, total }: { first: Card[]; /** Designs like the very first one. */ like: Card[]; tags: Tag[]; total: number }) {
  const t = useT();
  const [tag, setTag] = useKept('kind', '');
  const [at, setAt] = useKept('at', 0);
  const [all, setAll] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const [variant, setVariant] = useState<{ id: string; photo: Shot } | null>(null);
  const strip = useRef<HTMLUListElement>(null);
  const small = useRef<HTMLUListElement>(null);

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
  // The whole list comes as soon as the page has settled: the small pictures are chosen from it.
  useEffect(() => { const timer = setTimeout(() => void loadCards().then(setAll).catch(() => undefined), 900); return () => clearTimeout(timer); }, []);
  useEffect(() => { small.current?.scrollTo({ left: 0, behavior: 'instant' }); }, [now?.id]);

  const others = useMemo(() => (!now ? [] : all ? similarTo(all, now, SMALL) : now.id === first[0]?.id ? like : []), [all, first, like, now]);
  const own = now?.photos ?? [];
  const chosen = variant?.id === now?.id ? variant?.photo : undefined;
  const show = (card: Card, photo?: string) => { load(); openOrder(card, { photo, among: list, onMove: (next) => { const index = list.findIndex((item) => item.id === next.id); if (index >= 0) jump(index); } }); };
  /** A small picture of another design brings that one into the large frame. */
  const bring = (card: Card) => { const index = list.findIndex((item) => item.id === card.id); if (index >= 0) jump(index); else show(card); };
  const onScroll = (event: React.UIEvent<HTMLUListElement>) => {
    const index = Math.round(event.currentTarget.scrollLeft / Math.max(1, event.currentTarget.clientWidth));
    if (index !== at && index < list.length) setAt(index);
  };
  if (!now) return null;

  return (
    <section aria-label={t('Design dekhein')} className="mx-2 mt-2.5 md:mx-auto md:max-w-[1216px]">
      <KindTags tags={tags} value={tag} total={total} onChange={(slug) => void choose(slug)} keep="home-kinds" className="-me-2 md:me-0" />
      <div dir="ltr" className="relative z-10 mt-2 h-[calc(100svh-378px)] max-h-[620px] min-h-[290px] rounded-[28px] bg-blush shadow-[0_18px_40px_-22px_rgba(80,35,20,.55)] md:h-[560px]">
        <ul ref={strip} aria-label={t('Sab design')} onScroll={onScroll} onPointerDown={load} className="no-bar flex h-full snap-x snap-mandatory overflow-x-auto rounded-[28px] overscroll-x-contain">
          {list.map((card, index) => (
            <li key={card.id} aria-hidden={index !== at} className="relative h-full w-full shrink-0 snap-center snap-always overflow-hidden">
              {Math.abs(index - at) < 3 && (
                <button type="button" onClick={() => show(card, index === at ? chosen?.url : undefined)} aria-label={`${t('Kholein')}: ${t.title(card.title)}`} tabIndex={index === at ? 0 : -1} className="absolute inset-0 block w-full cursor-pointer"><Framed src={(index === at && chosen?.url) || card.photo} alt={t.title(card.title)} ratio={(index === at && chosen?.ratio) || card.ratio} fill eager={index <= at + 1} /></button>
              )}
            </li>
          ))}
        </ul>
        <DesignNo id={now.id} className="bottom-3 start-3" />
        <button type="button" onClick={() => step(-1)} aria-label={t('Pichla design')} className={`${round} start-2`}><ChevronLeft size={23} aria-hidden="true" /></button>
        <button type="button" onClick={() => step(1)} aria-label={t('Agla design')} className={`${round} end-2`}><ChevronRight size={23} aria-hidden="true" /></button>
        <DetailTag key={now.id} card={now} over={Boolean(now.box)} />
      </div>
      <ul ref={small} aria-label={t('Is ke variants aur milte julte design')} className="no-bar -me-2 mt-2 flex h-[58px] md:me-0 gap-1.5 overflow-x-auto overscroll-x-contain pe-2 md:h-[84px] md:gap-2.5">
        {own.length > 1 && own.map((photo, index) => <li key={photo.url} className="shrink-0"><button type="button" aria-label={`${t('Variant {0}', index + 1)}: ${t.title(now.title)}`} aria-current={photo.url === (chosen?.url ?? now.photo)} onClick={() => setVariant({ id: now.id, photo })} className={`${thumb} ${photo.url === (chosen?.url ?? now.photo) ? 'ring-night' : 'ring-genda'}`}><Photo src={photo.url} alt="" ratio={1} className="!bg-transparent" /></button></li>)}
        {others.map((card) => <li key={card.id} className="shrink-0"><button type="button" aria-label={`${t('Milta julta')}: ${t.title(card.title)}`} onClick={() => bring(card)} className={`${thumb} ring-ink/10`}><Photo src={card.photo} alt="" ratio={1} className="!bg-transparent" /></button></li>)}
      </ul>
    </section>
  );
}

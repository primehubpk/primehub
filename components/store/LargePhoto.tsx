'use client';

import { ArrowLeft, ArrowRight, ShoppingBag, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { plainName } from '@/lib/details';
import { useMine } from '@/lib/mine';
import { askFor } from '@/lib/options';
import { similarTo } from '@/lib/pick';
import { sizeSpan } from '@/lib/sizes';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { openOrder, type Opened as State, quickAdd, useUi } from '@/lib/ui';
import Ask from './Ask';
import DesignNo from './DesignNo';
import DetailTag from './DetailTag';
import Framed from './Framed';
import Photo from './Photo';
import Price from './Price';
import Sheet from './Sheet';

/**
 * One design as a large photo, its variants and designs like it right below. A tap on the photo
 * opens the order box. Mounted once; any photo can open it.
 */
export default function LargePhoto() {
  const open = useUi((state) => state.details);
  return open ? <Opened {...open} /> : null;
}

const CELLS = 10;

function Opened({ card, among, onMove, photo }: State) {
  const [way, setWay] = useState(0);
  const [all, setAll] = useState(cardsNow);
  const body = useRef<HTMLDivElement>(null);
  const at = Math.max(0, among.findIndex((item) => item.id === card.id));

  useEffect(() => { if (!all) loadCards().then(setAll).catch(() => undefined); }, [all]);
  useEffect(() => { useMine.getState().see(card.id); body.current?.parentElement?.scrollTo({ top: 0 }); }, [card.id]);

  const show = (next: Card, by = 0) => {
    setWay(by);
    const open = useUi.getState().details;
    if (open) useUi.setState({ details: { ...open, card: next, photo: undefined } });
    onMove?.(next);
  };
  const like = useMemo(() => similarTo(all ?? among, card, 34), [all, among, card]);

  return (
    <Sheet title={plainName(card.title)} bare onClose={() => useUi.setState({ details: null })}>
      <div ref={body} className="flex min-h-full flex-col">
        <One key={card.id} card={card} start={photo} way={way} many={among.length > 1} like={like} onStep={(by) => show(among[(at + by + among.length) % among.length], by)} onShow={show} />
      </div>
    </Sheet>
  );
}

const round = 'grid size-11 shrink-0 place-items-center rounded-full border border-ink/15 bg-white/90 text-ink';

function One({ card, start, way, many, like, onStep, onShow }: { card: Card; start?: string; way: number; many: boolean; like: Card[]; onStep: (by: 1 | -1) => void; onShow: (card: Card) => void }) {
  const photos = card.photos ?? [{ url: card.photo, ratio: card.ratio }];
  const [shown, setShown] = useState(() => Math.max(0, photos.findIndex((item) => item.url === start)));
  const finger = useRef({ x: 0, y: 0 });
  const photo = photos[shown] ?? photos[0];
  const ask = askFor(card.options);
  const own = photos.length > 1 ? photos.slice(0, CELLS) : [];

  /** The arrows go through its own photos first, then on to the next design. */
  const walk = (by: 1 | -1) => { if (photos[shown + by]) setShown(shown + by); else if (many) onStep(by); };
  const onTouchEnd = (event: React.TouchEvent) => {
    const dx = event.changedTouches[0].clientX - finger.current.x, dy = event.changedTouches[0].clientY - finger.current.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) walk(dx < 0 ? 1 : -1);
  };
  const order = () => openOrder(card, { photo: shown ? photo.url : undefined });
  const line = [card.facts.pack && (card.facts.count ? `${card.facts.pack} (${card.facts.count})` : card.facts.pack), sizeSpan(card.sizes)].filter(Boolean).join(' · ');

  return (
    <>
      <div className="relative shrink-0 overflow-hidden" onTouchStart={(event) => { finger.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
        <button type="button" onClick={order} aria-label={`Order karein: ${card.title}`} className={`block w-full ${way ? (way > 0 ? 'in-right' : 'in-left') : ''}`}><Framed src={photo.url} alt={card.title} ratio={photo.ratio} frame={Math.max(0.95, Math.min(1.15, photos[0].ratio))} eager /></button>
        <DesignNo id={card.id} className="bottom-3 right-3" />
        {photos.length > 1 && <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-bold tabular-nums leading-none text-white">{shown + 1} / {photos.length}</p>}
        {(many || photos.length > 1) && (
          <>
            <button type="button" onClick={() => walk(-1)} aria-label="Pichli photo" className={`${round} absolute left-2.5 top-1/2 -translate-y-1/2 shadow-md`}><ArrowLeft size={20} aria-hidden="true" /></button>
            <button type="button" onClick={() => walk(1)} aria-label="Agli photo" className={`${round} absolute right-2.5 top-1/2 -translate-y-1/2 shadow-md`}><ArrowRight size={20} aria-hidden="true" /></button>
          </>
        )}
        <button type="button" onClick={() => useUi.setState({ details: null })} aria-label="Band karein" className="absolute right-2.5 top-2.5 grid size-[42px] place-items-center rounded-full bg-ink text-white shadow-lg"><X size={21} aria-hidden="true" /></button>
        <DetailTag card={card} side="left" />
      </div>
      {/* Its own photos first, then designs like it, so the two lines are always full. */}
      <ul aria-label="Is ke variants aur milte julte design" className="grid grid-cols-5 gap-1.5 px-2 pt-2">
        {own.map((item, index) => <li key={item.url}><button type="button" aria-label={`Photo ${index + 1}`} aria-current={index === shown} onClick={() => setShown(index)} className={`block w-full overflow-hidden rounded-xl bg-white ring-2 ${index === shown ? 'ring-night' : 'ring-genda/70'}`}><Photo src={item.url} alt="" ratio={1} /></button></li>)}
        {like.slice(0, CELLS - own.length).map((item) => <li key={item.id}><button type="button" onClick={() => onShow(item)} aria-label={item.title} className="block w-full overflow-hidden rounded-xl bg-white"><Photo src={item.photo} alt="" ratio={1} /></button></li>)}
      </ul>

      <div className="px-4 pt-3.5 text-center">
        <h2 className="font-display text-[1.75rem] leading-[1.02] [text-wrap:balance]">{plainName(card.title)}</h2>
        {line && <p className="mt-1.5 text-[.92rem] font-semibold text-muted">{line}</p>}
        <div className="mt-2 flex justify-center"><Price price={card.price} was={card.was} size="lg" /></div>
      </div>
      {like.length > 0 && (
        <section className="mt-6 px-2 pb-6">
          <h3 className="mb-3 px-2 font-display text-2xl">Is se milte julte</h3>
          <ul className="columns-2 gap-2 [&>li]:mb-2 [&>li]:break-inside-avoid">
            {like.slice(CELLS - own.length).map((item) => <li key={item.id}><button type="button" onClick={() => onShow(item)} aria-label={item.title} className="block w-full overflow-hidden rounded-xl bg-white"><Photo src={item.photo} alt="" ratio={item.ratio} /></button></li>)}
          </ul>
        </section>
      )}

      <div className="sticky bottom-0 z-20 mt-auto flex items-center gap-2 border-t border-line bg-white px-3 pb-[calc(.7rem+var(--safe-b))] pt-2.5">
        <Ask card={card} className="min-h-[52px] rounded-full border border-ink/20 bg-white px-3.5 text-[.86rem]" />
        {card.stock < 1
          ? <p className="grid min-h-[52px] flex-1 place-items-center rounded-full bg-line/70 font-bold text-muted">Khatam ho gayi</p>
          : (
            <button type="button" onClick={() => (ask ? order() : quickAdd(card))} className="btn-dark !min-h-[52px] min-w-0 flex-1 whitespace-nowrap !gap-1.5 !px-2 text-[1rem]">
              {ask || <><ShoppingBag size={19} aria-hidden="true" className="text-genda" /> Add to Cart</>} <span className="font-semibold tabular-nums text-genda">{rupees(card.price)}</span>
            </button>
          )}
      </div>
    </>
  );
}

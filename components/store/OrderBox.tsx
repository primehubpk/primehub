'use client';

import { ChevronLeft, ChevronRight, Share2, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { plainName } from '@/lib/details';
import { useMine } from '@/lib/mine';
import { askFor, startOption, titleFor } from '@/lib/options';
import { mixed, similarTo } from '@/lib/pick';
import { shareDesign } from '@/lib/share';
import { sizeSpan } from '@/lib/sizes';
import { rupees } from '@/lib/text';
import { track } from '@/lib/track';
import type { Card, Option } from '@/lib/types';
import { addToCart, closeOrder, type Picked, useUi } from '@/lib/ui';
import Ask from './Ask';
import BoxChoices from './BoxChoices';
import BoxInside from './BoxInside';
import DesignNo from './DesignNo';
import DetailRows from './DetailRows';
import DetailTag from './DetailTag';
import Framed from './Framed';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import Price from './Price';
import { Wall } from './ProductCard';
import Sheet from './Sheet';
import { SizeLink } from './SizeGuide';
import Stepper from './Stepper';
import Viewer from './Viewer';
import { useT } from './Lang';

/**
 * An opened design, the same everywhere: the photo, right under it the name, price, sizes and cart
 * button, then its details, designs like it and everything else. Mounted once; any photo can open it.
 */
export default function OrderBox() {
  const picked = useUi((state) => state.picked);
  return picked.map(({ key, ...item }) => <Box key={key} {...item} />);
}

/** The window stays while its design changes: by the arrows, or by another deal box. */
function Box({ card: first, photo, size, among = [], onMove }: Omit<Picked, 'key'>) {
  const t = useT();
  const [card, setCard] = useState(first);
  const [way, setWay] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  const at = among.findIndex((item) => item.id === card.id);
  const show = (next: Card, by = 0) => {
    setWay(by);
    setCard(next);
    onMove?.(next);
    body.current?.parentElement?.scrollTo({ top: 0 });
  };
  const step = (by: 1 | -1) => show(among[(at + by + among.length) % among.length], by);
  return (
    <Sheet title={`${t('Order karein')}: ${t.title(plainName(card.title))}`} bare onClose={closeOrder}>
      <div ref={body} className="flex min-h-full flex-col">
        <Design key={card.id} card={card} from={card === first ? photo : undefined} size={card === first ? size : undefined} way={way} onStep={at >= 0 && among.length > 1 ? step : undefined} onBox={show} />
      </div>
    </Sheet>
  );
}

const arrow = 'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[0_4px_16px_-4px_rgba(40,20,15,.4)]';

type Props = { card: Card; from?: string; size?: string; way: number; onStep?: (by: 1 | -1) => void; onBox: (card: Card) => void };

function Design({ card, from, size, way, onStep, onBox }: Props) {
  const t = useT();
  const mySize = useMine((state) => state.size);
  const photos = card.photos ?? [{ url: card.photo, ratio: card.ratio }];
  const [option, setOption] = useState(() => startOption(card.options, { photo: from, size }, mySize));
  const [shown, setShown] = useState(() => Math.max(0, photos.findIndex((item) => item.url === (from ?? option?.photo))));
  const [missing, setMissing] = useState(false);
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const finger = useRef({ x: 0, y: 0 });
  const photo = photos[shown] ?? photos[0];
  const ask = option ? '' : askFor(card.options);
  const price = option?.price ?? card.price;
  const gone = card.stock < 1;

  useEffect(() => {
    track('ViewContent', [{ id: card.id, price: card.price }]);
    useMine.getState().see(card.id);
  }, [card]);

  const choose = (next: Option) => {
    setOption(next);
    setMissing(false);
    setQty((count) => Math.min(count, Math.max(1, next.stock)));
    const index = photos.findIndex((item) => item.url === next.photo);
    if (index >= 0) setShown(index);
  };
  /** A variant's photo also chooses that variant, unless its size still has to be said. */
  const look = (index: number) => {
    setShown(index);
    const same = card.options.filter((entry) => entry.photo === photos[index].url && entry.stock > 0);
    const own = same.find((entry) => entry.short === option?.short) ?? (same.length === 1 ? same[0] : undefined);
    if (own) setOption(own);
  };
  /** The arrows go through its own photos first, then on to the next design. */
  const walk = (by: 1 | -1) => {
    if (photos[shown + by]) look(shown + by);
    else if (onStep) onStep(by);
    else look((shown + by + photos.length) % photos.length);
  };
  const walks = photos.length > 1 || Boolean(onStep);
  const onTouchEnd = (event: React.TouchEvent) => {
    const dx = event.changedTouches[0].clientX - finger.current.x, dy = event.changedTouches[0].clientY - finger.current.y;
    if (walks && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) walk(dx < 0 ? 1 : -1);
  };
  const add = () => {
    if (ask) { setMissing(true); picker.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    addToCart(card, option, qty);
  };
  const { pack, count } = card.facts;
  const line = [pack && (count ? `${t(pack)} (${t(count)})` : t(pack)), t(sizeSpan(card.sizes))].filter(Boolean).join(' · ');

  return (
    <>
      {/* The box follows the photo; only a very tall one stops before it pushes the price off the screen. */}
      <div dir="ltr" className="relative w-full shrink-0 overflow-hidden" style={{ aspectRatio: Math.min(1.4, photo.ratio), maxHeight: 'min(53dvh, 520px)' }} onTouchStart={(event) => { finger.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
        <button type="button" onClick={() => setZoom(true)} aria-label={t('Photo bari karein')} className={`block size-full cursor-zoom-in ${way ? (way > 0 ? 'in-right' : 'in-left') : ''}`}><Framed src={photo.url} alt={t.title(card.title)} ratio={photo.ratio} fill eager /></button>
        <button type="button" onClick={closeOrder} aria-label={t('Band karein')} className="absolute start-2.5 top-2.5 z-10 grid size-11 place-items-center rounded-full bg-ink text-white shadow-lg"><ChevronLeft size={25} aria-hidden="true" /></button>
        <DesignNo id={card.id} className="bottom-3 end-3" />
        {photos.length > 1 && <p className="pointer-events-none absolute bottom-3 start-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-bold tabular-nums leading-none text-white">{shown + 1} / {photos.length}</p>}
        {walks && (
          <>
            <button type="button" onClick={() => walk(-1)} aria-label={t('Pichli photo')} className={`${arrow} start-2.5`}><ChevronLeft size={23} aria-hidden="true" /></button>
            <button type="button" onClick={() => walk(1)} aria-label={t('Agli photo')} className={`${arrow} end-2.5`}><ChevronRight size={23} aria-hidden="true" /></button>
          </>
        )}
        <DetailTag card={card} over />
      </div>
      {photos.length > 1 && (
        <ul aria-label={t('Is ke variants')} className="no-bar flex shrink-0 gap-1.5 overflow-x-auto px-3 pt-2.5">
          {photos.map((item, index) => <li key={item.url} className="shrink-0"><button type="button" aria-label={t('Photo {0}', index + 1)} aria-current={index === shown} onClick={() => look(index)} className={`block w-[56px] overflow-hidden rounded-xl border-2 bg-white ${index === shown ? 'border-night' : 'border-transparent'}`}><Photo src={item.url} alt="" ratio={1} /></button></li>)}
        </ul>
      )}

      <div className="px-4 pt-3">
        <h2 className="font-display text-[1.55rem] leading-[1.05] [text-wrap:balance]">{t.title(plainName(card.title))}</h2>
        {line && <p className="mt-1 text-[.92rem] font-semibold text-muted">{line}</p>}
        <div className="mt-2"><Price price={price * qty} was={card.was * qty} size="lg" unit={card.box && qty === 1 ? 'box' : undefined} /></div>
        {(card.options.length > 1 || card.options[0]?.short) && (
          <div ref={picker} className="mt-3">
            <div className="mb-1 flex min-h-[40px] items-center justify-between gap-3"><h3 className="font-bold">{t(titleFor(card.options))}</h3><SizeLink sizes={card.sizes} className="min-h-[40px] text-[.9rem]" /></div>
            <OptionPicker options={card.options} value={option} missing={missing} compact onChange={choose} start={from} />
          </div>
        )}
        {card.box && <BoxInside lines={card.box.inside} className="mt-3" />}
        <div className="mt-3 flex items-center justify-between gap-3">
          {!gone && <Stepper qty={qty} most={Math.min(20, option?.stock ?? card.stock)} onChange={setQty} />}
          <button type="button" onClick={() => void shareDesign(card)} className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-[.86rem] font-semibold text-mor"><Share2 size={17} aria-hidden="true" /> {t('Dost ko bhejein')}</button>
        </div>
      </div>
      <BoxChoices card={card} onPick={(next) => onBox(next)} />
      <section className="px-4 pt-4">
        <h3 className="mb-2 font-display text-2xl">{t('Poori details')}</h3>
        <DetailRows card={card} />
      </section>
      <More card={card} />

      <div className="sticky bottom-0 z-20 mt-auto flex items-center gap-2 border-t border-line bg-white px-3 pb-[calc(.7rem+var(--safe-b))] pt-2.5">
        <Ask card={card} className="min-h-[52px] rounded-full border border-ink/20 bg-white px-3.5 text-[.86rem]" />
        {gone
          ? <p className="grid min-h-[52px] flex-1 place-items-center rounded-full bg-line/70 font-bold text-muted">{t('Khatam ho gayi')}</p>
          : (
            <button type="button" onClick={add} className="btn-dark !min-h-[52px] min-w-0 flex-1 whitespace-nowrap !gap-1.5 !px-2 text-[1rem]">
              {t(ask) || <><ShoppingBag size={19} aria-hidden="true" className="text-genda" /> {t('Add to Cart')}</>} <span className="font-semibold tabular-nums text-genda">{rupees(price * qty)}</span>
            </button>
          )}
      </div>
      {zoom && <Viewer title={card.title} photos={photos} start={shown} onClose={() => setZoom(false)} />}
    </>
  );
}

const PAGE = 12;

/** Designs like this one, then one of each kind in turn: the list goes on as long as the finger does. */
function More({ card }: { card: Card }) {
  const t = useT();
  const [all, setAll] = useState(cardsNow);
  const [shown, setShown] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!all) loadCards().then(setAll).catch(() => undefined); }, [all]);
  const like = useMemo(() => (all ? similarTo(all, card, 20) : []), [all, card]);
  const rest = useMemo(() => {
    const used = new Set([card.id, ...like.map((item) => item.id)]);
    return shown && all ? mixed(all.filter((item) => item.stock > 0 && !used.has(item.id))) : [];
  }, [all, card, like, shown]);
  const more = Boolean(all) && (!shown || shown < rest.length);
  useEffect(() => {
    const node = end.current;
    if (!node || !more) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((count) => count + PAGE); }, { root: node.closest('.overflow-y-auto'), rootMargin: '900px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [more, shown]);
  if (!like.length) return null;
  return (
    <div className="order-wall px-4 pb-6">
      <h3 className="mb-4 pt-7 font-display text-2xl">{t('Is se milte julte')}</h3>
      <Wall cards={like} />
      {rest.length > 0 && <><h3 className="mb-4 pt-9 font-display text-2xl">{t('Aur designs')}</h3><Wall cards={rest.slice(0, shown)} /></>}
      {more && <div ref={end} className="py-8 text-center text-muted">{t('Aur aa rahi hain...')}</div>}
    </div>
  );
}

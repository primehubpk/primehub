'use client';

import { ArrowLeft, ArrowRight, MessageCircleQuestion, Share2, ShoppingBag, X, ZoomIn } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { plainName } from '@/lib/details';
import { useMine } from '@/lib/mine';
import { similarTo } from '@/lib/pick';
import { shareDesign } from '@/lib/share';
import { sizeSpan } from '@/lib/sizes';
import { rupees } from '@/lib/text';
import type { Card, Option } from '@/lib/types';
import { addToCart, type Opened as State, useUi } from '@/lib/ui';
import DesignNo from './DesignNo';
import DetailRows from './DetailRows';
import Framed from './Framed';
import Heart from './Heart';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import Price from './Price';
import Sheet from './Sheet';
import { useChosen } from './useChosen';
import Viewer from './Viewer';

/**
 * The card of one design: it hangs on the shop's rod with its neighbours beside it, and everything
 * to choose and order it is right below. Mounted once; any photo can open it.
 */
export default function DesignCard() {
  const open = useUi((state) => state.details);
  return open ? <Opened {...open} /> : null;
}

function Opened({ card, among, onMove, look }: State) {
  const [way, setWay] = useState(0);
  const [all, setAll] = useState(cardsNow);
  const body = useRef<HTMLDivElement>(null);
  const at = Math.max(0, among.findIndex((item) => item.id === card.id));

  useEffect(() => { if (!all) loadCards().then(setAll).catch(() => undefined); }, [all]);
  useEffect(() => { useMine.getState().see(card.id); body.current?.parentElement?.scrollTo({ top: 0 }); }, [card.id]);

  const show = (next: Card, by = 0) => {
    setWay(by);
    const open = useUi.getState().details;
    if (open) useUi.setState({ details: { ...open, card: next } });
    onMove?.(next);
  };
  const step = (by: 1 | -1) => show(among[(at + by + among.length) % among.length], by);
  const like = useMemo(() => similarTo(all ?? among, card, 24), [all, among, card]);

  return (
    <Sheet title={plainName(card.title)} bare onClose={() => useUi.setState({ details: null })}>
      <div ref={body} className="flex min-h-full flex-col bg-[radial-gradient(95%_46%_at_50%_26%,#fff_0%,rgba(255,255,255,0)_72%),linear-gradient(#FFF4EF_0%,#FDEAE3_46%,#FFFCFB_78%)]">
        <Hung
          key={card.id}
          card={card}
          large={look === 'photo'}
          way={way}
          at={at}
          count={among.length}
          before={among.length > 2 ? among[(at - 1 + among.length) % among.length] : undefined}
          after={among.length > 1 ? among[(at + 1) % among.length] : undefined}
          like={like}
          onStep={step}
          onShow={show}
        />
      </div>
    </Sheet>
  );
}

type HungProps = {
  card: Card; large: boolean; way: number; at: number; count: number; before?: Card; after?: Card; like: Card[];
  onStep: (by: 1 | -1) => void;
  onShow: (card: Card) => void;
};

const round = 'grid size-11 shrink-0 place-items-center rounded-full border border-ink/15 bg-white/90 text-ink';
const small = 'inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-ink/15 bg-white/80 px-4 text-[.86rem] font-semibold';
const pad = (value: number) => String(value).padStart(2, '0');

function Hung({ card, large, way, at, count, before, after, like, onStep, onShow }: HungProps) {
  const photos = card.photos ?? [{ url: card.photo, ratio: card.ratio }];
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const [shown, setShown] = useState(() => Math.max(0, photos.findIndex((item) => item.url === option?.photo)));
  const [zoom, setZoom] = useState(false);
  const picker = useRef<HTMLDivElement>(null);
  const finger = useRef({ x: 0, y: 0 });
  const photo = photos[shown] ?? photos[0];
  const price = option?.price ?? card.price;

  const choose = (next: Option) => {
    setOption(next);
    setMissing(false);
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
  /** On the large photo the arrows go through its own photos first, then on to the next design. */
  const walk = (by: 1 | -1) => { if (photos[shown + by]) look(shown + by); else onStep(by); };
  const add = () => {
    if (card.options.length > 1 && !option) { setMissing(true); picker.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    addToCart(card, option);
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const dx = event.changedTouches[0].clientX - finger.current.x, dy = event.changedTouches[0].clientY - finger.current.y;
    if (count > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) (large ? walk : onStep)(dx < 0 ? 1 : -1);
  };
  const line = [card.facts.pack && (card.facts.count ? `${card.facts.pack} (${card.facts.count})` : card.facts.pack), sizeSpan(card.sizes)].filter(Boolean).join(' · ');

  const beside = (item: Card | undefined, by: 1 | -1) => (
    <span className="flex w-[15%] shrink-0 flex-col items-center">
      {item && (
        <>
          <span className="h-7 w-px bg-night/50" />
          <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => onStep(by)} className="w-full opacity-50"><Photo src={item.photo} alt="" ratio={item.ratio} eager className="rounded-lg !bg-white ring-2 ring-white" /></button>
        </>
      )}
    </span>
  );
  return (
    <>
      {large ? (
        <>
          <div className="relative shrink-0" onTouchStart={(event) => { finger.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
            <button type="button" onClick={() => setZoom(true)} aria-label="Photo bari karein" className={`block w-full cursor-zoom-in ${way ? (way > 0 ? 'in-right' : 'in-left') : ''}`}><Framed src={photo.url} alt={card.title} ratio={photo.ratio} frame={Math.max(0.95, Math.min(1.15, photos[0].ratio))} eager /></button>
            <DesignNo id={card.id} className="left-3 top-3" />
            {photos.length > 1 && <p className="pointer-events-none absolute bottom-3 left-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-bold tabular-nums leading-none text-white">{shown + 1} / {photos.length}</p>}
            {count > 1 && (
              <>
                <button type="button" onClick={() => walk(-1)} aria-label="Pichli photo" className={`${round} absolute left-2.5 top-1/2 -translate-y-1/2 shadow-md`}><ArrowLeft size={20} aria-hidden="true" /></button>
                <button type="button" onClick={() => walk(1)} aria-label="Agli photo" className={`${round} absolute right-2.5 top-1/2 -translate-y-1/2 shadow-md`}><ArrowRight size={20} aria-hidden="true" /></button>
              </>
            )}
            <button type="button" onClick={() => useUi.setState({ details: null })} aria-label="Band karein" className="absolute right-2.5 top-2.5 grid size-[42px] place-items-center rounded-full bg-ink text-white shadow-lg"><X size={21} aria-hidden="true" /></button>
          </div>
          {/* Its own photos first, then designs like it, so the two lines are always full. */}
          <ul aria-label="Is ke variants aur milte julte design" className="grid grid-cols-5 gap-1.5 px-2 pt-2">
            {photos.length > 1 && photos.slice(0, 10).map((item, index) => <li key={item.url}><button type="button" aria-label={`Photo ${index + 1}`} aria-current={index === shown} onClick={() => look(index)} className={`block w-full overflow-hidden rounded-xl bg-white ring-2 ${index === shown ? 'ring-night' : 'ring-genda/70'}`}><Photo src={item.url} alt="" ratio={1} /></button></li>)}
            {like.slice(0, 10 - (photos.length > 1 ? Math.min(10, photos.length) : 0)).map((item) => <li key={item.id}><button type="button" onClick={() => onShow(item)} aria-label={item.title} className="block w-full overflow-hidden rounded-xl bg-white"><Photo src={item.photo} alt="" ratio={1} /></button></li>)}
          </ul>
        </>
      ) : (
      <div className="relative shrink-0 pt-6" onTouchStart={(event) => { finger.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
        {/* The rod. */}
        <span aria-hidden="true" className="absolute inset-x-4 top-[21px] h-[5px] rounded-full bg-gradient-to-b from-[#3E6F6A] to-night-deep shadow-[0_5px_8px_-3px_rgba(20,40,38,.5)] before:absolute before:-left-1 before:-top-[3px] before:size-[11px] before:rounded-full before:bg-genda after:absolute after:-right-1 after:-top-[3px] after:size-[11px] after:rounded-full after:bg-genda" />
        <div className="flex h-[min(41dvh,400px)] items-start justify-center gap-2.5 px-3">
          {beside(before, -1)}
          <span className={`swing flex h-full min-w-0 flex-1 flex-col items-center ${way ? (way > 0 ? 'from-right' : 'from-left') : ''}`}>
            <span aria-hidden="true" className="h-4 w-[2px] shrink-0 bg-night/70" />
            <button type="button" onClick={() => setZoom(true)} aria-label="Photo bari karein" className="fit min-h-0 w-full flex-1 cursor-zoom-in !items-start !justify-items-center"><Photo src={photo.url} alt={card.title} ratio={photo.ratio} eager className="rounded-[20px] !bg-white shadow-[0_22px_34px_-16px_rgba(80,35,20,.6)] ring-[5px] ring-white" /></button>
          </span>
          {beside(after, 1)}
        </div>
        <DesignNo id={card.id} className="left-3 top-1" />
        {count > 1 && (
          <>
            <button type="button" onClick={() => onStep(-1)} aria-label="Pichla design" className={`${round} absolute bottom-0 left-2.5`}><ArrowLeft size={20} aria-hidden="true" /></button>
            <button type="button" onClick={() => onStep(1)} aria-label="Agla design" className={`${round} absolute bottom-0 right-2.5`}><ArrowRight size={20} aria-hidden="true" /></button>
          </>
        )}
        <button type="button" onClick={() => useUi.setState({ details: null })} aria-label="Band karein" className="absolute right-2 top-[3px] grid size-[42px] place-items-center rounded-full bg-ink text-white shadow-lg"><X size={21} aria-hidden="true" /></button>
      </div>
      )}

      <div className="px-4 pt-3.5 text-center">
        {count > 1 && !large && <p className="mb-1 text-xs font-bold tabular-nums tracking-[.08em] text-muted">{pad(at + 1)} / {pad(count)}</p>}
        <h2 className="font-display text-[1.75rem] leading-[1.02] [text-wrap:balance]">{plainName(card.title)}</h2>
        {line && <p className="mt-1.5 text-[.92rem] font-semibold text-muted">{line}</p>}
        <div className="mt-2 flex justify-center"><Price price={price} was={card.was} size="lg" /></div>
      </div>

      {!large && photos.length > 1 && (
        <ul aria-label="Is ke variants" className="mt-3.5 flex flex-wrap justify-center gap-2 px-4">
          {photos.map((item, index) => (
            <li key={item.url}>
              <button type="button" aria-label={`Photo ${index + 1}`} aria-current={index === shown} onClick={() => look(index)} className={`block w-[58px] overflow-hidden rounded-xl border-2 bg-white ${index === shown ? 'border-night' : 'border-transparent'}`}><Photo src={item.url} alt="" ratio={1} /></button>
            </li>
          ))}
        </ul>
      )}
      {(card.options.length > 1 || card.options[0]?.short) && (
        <div ref={picker} className="mt-3.5 flex justify-center px-4"><OptionPicker options={card.options} value={option} missing={missing} compact centred onChange={choose} /></div>
      )}

      <div className="mt-4 flex justify-center gap-2">
        <button type="button" onClick={() => setZoom(true)} className={small}><ZoomIn size={17} aria-hidden="true" /> Zoom</button>
        <button type="button" onClick={() => void shareDesign(card)} className={small}><Share2 size={16} aria-hidden="true" /> Dost ko bhejein</button>
      </div>

      <section className="mt-6 px-4">
        <h3 className="mb-2 font-display text-2xl">Poori details</h3>
        <DetailRows card={card} />
      </section>
      {like.length > 0 && (
        <section className="mt-6 px-4 pb-6">
          <h3 className="mb-3 font-display text-2xl">Is se milte julte</h3>
          <ul className={large ? 'columns-2 gap-2 [&>li]:mb-2 [&>li]:break-inside-avoid' : 'grid grid-cols-3 gap-2'}>
            {like.slice(0, large ? 24 : 12).map((item) => <li key={item.id}><button type="button" onClick={() => onShow(item)} aria-label={item.title} className="block w-full overflow-hidden rounded-xl bg-white"><Photo src={item.photo} alt="" ratio={large ? item.ratio : 1} /></button></li>)}
          </ul>
        </section>
      )}

      <div className="sticky bottom-0 z-10 mt-auto flex items-center gap-2 border-t border-line bg-white/95 px-3 pb-[calc(.7rem+var(--safe-b))] pt-2.5 backdrop-blur">
        <Heart id={card.id} title={card.title} className="!size-12 border border-ink/15 bg-white" />
        <button type="button" onClick={() => useUi.setState({ asking: card })} aria-label="Sawal poochein" className="grid size-12 shrink-0 place-items-center rounded-full border border-ink/15 bg-white"><MessageCircleQuestion size={22} aria-hidden="true" className="text-mor" /></button>
        {card.stock < 1
          ? <p className="grid min-h-[52px] flex-1 place-items-center rounded-full bg-line/70 font-bold text-muted">Khatam ho gayi</p>
          : (
            <button type="button" onClick={add} className="btn-dark !min-h-[52px] min-w-0 flex-1 whitespace-nowrap !gap-1.5 !px-2 text-[1rem]">
              <ShoppingBag size={20} aria-hidden="true" className="text-genda" /> Add to Cart <span className="font-semibold tabular-nums text-genda">{rupees(price)}</span>
            </button>
          )}
      </div>
      {zoom && <Viewer title={card.title} photos={photos} start={shown} onClose={() => setZoom(false)} />}
    </>
  );
}

'use client';

import { ChevronLeft, ChevronRight, Share2, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { plainName } from '@/lib/details';
import { useMine } from '@/lib/mine';
import { askFor, startOption, titleFor } from '@/lib/options';
import { similarTo } from '@/lib/pick';
import { shareDesign } from '@/lib/share';
import { sizeSpan } from '@/lib/sizes';
import { track } from '@/lib/track';
import type { Option } from '@/lib/types';
import { addToCart, closeOrder, type Picked, useUi } from '@/lib/ui';
import Ask from './Ask';
import DesignNo from './DesignNo';
import DetailRows from './DetailRows';
import Framed from './Framed';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import Price from './Price';
import { Wall } from './ProductCard';
import Sheet from './Sheet';
import Stepper from './Stepper';
import Viewer from './Viewer';

/** The order box: a design's photo, sizes, details and cart button. Mounted once; any card or photo can open it. */
export default function OrderBox() {
  const picked = useUi((state) => state.picked);
  return picked.map(({ key, ...item }) => <Box key={key} {...item} />);
}

const arrow = 'absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[0_4px_16px_-4px_rgba(40,20,15,.4)]';

function Box({ card, photo: from, size }: Omit<Picked, 'key'>) {
  const mySize = useMine((state) => state.size);
  const photos = card.photos ?? [{ url: card.photo, ratio: card.ratio }];
  const [option, setOption] = useState(() => startOption(card.options, { photo: from, size }, mySize));
  const [shown, setShown] = useState(() => Math.max(0, photos.findIndex((item) => item.url === (from ?? option?.photo))));
  const [missing, setMissing] = useState(false);
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [all, setAll] = useState(cardsNow);
  const picker = useRef<HTMLDivElement>(null);
  const finger = useRef({ x: 0, y: 0 });
  const photo = photos[shown] ?? photos[0];
  const ask = option ? '' : askFor(card.options);
  const price = option?.price ?? card.price;
  const gone = card.stock < 1;

  useEffect(() => {
    track('ViewContent', [{ id: card.id, price: card.price }]);
    useMine.getState().see(card.id);
    loadCards().then(setAll).catch(() => undefined);
  }, [card]);
  const like = useMemo(() => (all ? similarTo(all, card, 20) : []), [all, card]);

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
  const walk = (by: 1 | -1) => look((shown + by + photos.length) % photos.length);
  const onTouchEnd = (event: React.TouchEvent) => {
    const dx = event.changedTouches[0].clientX - finger.current.x, dy = event.changedTouches[0].clientY - finger.current.y;
    if (photos.length > 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) walk(dx < 0 ? 1 : -1);
  };
  const add = () => {
    if (ask) { setMissing(true); picker.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    addToCart(card, option, qty);
  };
  const line = [card.facts.pack && (card.facts.count ? `${card.facts.pack} (${card.facts.count})` : card.facts.pack), sizeSpan(card.sizes)].filter(Boolean).join(' · ');

  return (
    <Sheet
      title={`Order karein: ${plainName(card.title)}`}
      bare
      onClose={closeOrder}
      footer={gone
        ? <p className="grid min-h-[52px] place-items-center rounded-full bg-line/70 font-bold text-muted">Khatam ho gayi</p>
        : (
          <div className="flex items-center gap-2">
            <Ask card={card} className="min-h-[52px] rounded-full border border-ink/20 px-3.5 text-[.86rem]" />
            <button type="button" onClick={add} className="btn-dark !min-h-[52px] min-w-0 flex-1 whitespace-nowrap !gap-1.5 !px-2 text-[1rem]">
              {ask ? ask : <><ShoppingBag size={19} aria-hidden="true" className="text-genda" /> Add to Cart</>}
            </button>
          </div>
        )}
    >
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-page px-3 py-2.5">
        <button type="button" onClick={closeOrder} aria-label="Band karein" className="grid size-11 shrink-0 place-items-center rounded-full border border-ink/15 bg-white"><ChevronLeft size={24} aria-hidden="true" /></button>
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 font-bold leading-[1.15]">{plainName(card.title)}</h2>
          {line && <p className="mt-0.5 truncate text-[.84rem] font-semibold text-muted">{line}</p>}
        </div>
      </header>

      <div className="relative h-[min(43dvh,430px)]" onTouchStart={(event) => { finger.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchEnd={onTouchEnd}>
        <button type="button" onClick={() => setZoom(true)} aria-label="Photo bari karein" className="block size-full cursor-zoom-in"><Framed src={photo.url} alt={card.title} ratio={photo.ratio} fill eager /></button>
        <DesignNo id={card.id} className="left-3 top-3" />
        {photos.length > 1 && (
          <>
            <button type="button" onClick={() => walk(-1)} aria-label="Pichli photo" className={`${arrow} left-2.5`}><ChevronLeft size={23} aria-hidden="true" /></button>
            <button type="button" onClick={() => walk(1)} aria-label="Agli photo" className={`${arrow} right-2.5`}><ChevronRight size={23} aria-hidden="true" /></button>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <ul aria-label="Is ke variants" className="no-bar flex gap-2 overflow-x-auto px-3 pt-2.5">
          {photos.map((item, index) => <li key={item.url} className="shrink-0"><button type="button" aria-label={`Photo ${index + 1}`} aria-current={index === shown} onClick={() => look(index)} className={`block w-[62px] overflow-hidden rounded-xl border-2 bg-white ${index === shown ? 'border-night' : 'border-transparent'}`}><Photo src={item.url} alt="" ratio={1} /></button></li>)}
        </ul>
      )}

      <div className="space-y-4 px-4 pb-6 pt-3.5">
        <Price price={price * qty} was={card.was * qty} size="lg" />
        {(card.options.length > 1 || card.options[0]?.short) && (
          <div ref={picker}>
            <h3 className="mb-2 font-bold">{titleFor(card.options)}</h3>
            <OptionPicker options={card.options} value={option} missing={missing} compact onChange={choose} start={from} />
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          {!gone && <Stepper qty={qty} most={Math.min(20, option?.stock ?? card.stock)} onChange={setQty} />}
          <button type="button" onClick={() => void shareDesign(card)} className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap text-[.86rem] font-semibold text-mor"><Share2 size={17} aria-hidden="true" /> Dost ko bhejein</button>
        </div>
        <section>
          <h3 className="mb-2 pt-2 font-display text-2xl">Poori details</h3>
          <DetailRows card={card} />
        </section>
        {like.length > 0 && (
          <section>
            <h3 className="mb-4 pt-3 font-display text-2xl">Is se milte julte</h3>
            <div className="order-wall"><Wall cards={like} /></div>
          </section>
        )}
      </div>
      {zoom && <Viewer title={card.title} photos={photos} start={shown} onClose={() => setZoom(false)} />}
    </Sheet>
  );
}

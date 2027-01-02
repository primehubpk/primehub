'use client';

import { ShoppingBag, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useBackCloses } from '@/lib/back';
import { plainName } from '@/lib/details';
import { askFor } from '@/lib/options';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { addToCart, useUi } from '@/lib/ui';
import Abroad from './Abroad';
import Ask from './Ask';
import BoxInside from './BoxInside';
import OptionPicker from './OptionPicker';
import { useStoreInfo } from './StoreContext';
import { useChosen } from './useChosen';
import { useT } from './Lang';

const hole = 'absolute left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-[#F8EFE6] shadow-[inset_0_1px_2px_rgba(0,0,0,.5)]';

/**
 * A small black tag hanging on a photo, as on clothes in a shop. A tap turns it into the large black
 * card with everything about the design: price, what is in it, sizes, variants, cart and question.
 * With `over` that card opens over the page, where the photo is too low to hold all of it.
 */
export default function DetailTag({ card, over = false }: { card: Card; over?: boolean }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (open) return <Large key={card.id} card={card} onClose={() => setOpen(false)} />;
  return (
    <button key={card.id} type="button" onClick={() => (over ? useUi.setState({ details: card }) : setOpen(true))} aria-label={`${t('Details')}: ${t.title(card.title)}`} className="price-tag absolute end-2.5 top-0 z-10 flex flex-col items-center px-1 pb-1">
      <span aria-hidden="true" className="h-6 w-[2px] bg-genda" />
      <span className="relative -mt-1 block rotate-[4deg] rounded-[9px] bg-ink px-3.5 pb-2.5 pt-5 text-[.8rem] font-bold leading-none tracking-[.14em] text-white shadow-[0_12px_22px_-8px_rgba(0,0,0,.75)]">
        <span aria-hidden="true" className={`${hole} top-1.5`} />
        {t('DETAIL')}
        <span aria-hidden="true" className="ms-auto mt-1.5 block h-[1.5px] w-8 bg-genda" />
      </span>
    </button>
  );
}

/** The same tag, small, for the photo of every card in a list. Its black card opens over the page. */
export function SmallTag({ card }: { card: Card }) {
  const t = useT();
  return (
    <button type="button" onClick={() => useUi.setState({ details: card })} aria-label={`${t('Details')}: ${t.title(card.title)}`} className="absolute end-0 top-0 z-10 flex min-h-[44px] min-w-[52px] flex-col items-end pe-2">
      <span aria-hidden="true" className="me-[21px] h-2 w-[1.5px] bg-genda" />
      <span className="relative block rotate-[3deg] rounded-[6px] bg-ink/90 px-[7px] pb-[5px] pt-[9px] text-[.56rem] font-bold leading-none tracking-[.1em] text-white shadow-[0_5px_10px_-4px_rgba(0,0,0,.7)]">
        <span aria-hidden="true" className="absolute left-1/2 top-[3px] size-1 -translate-x-1/2 rounded-full bg-[#F8EFE6]" />
        {t('DETAIL')}
      </span>
    </button>
  );
}

/** Lies on the photo it hangs on, and a little on the small ones under it when it says much; or, with `inline`, takes a place of its own. */
export function Large({ card, onClose, inline = false }: { card: Card; onClose: () => void; inline?: boolean }) {
  const t = useT();
  const { delivery } = useStoreInfo();
  useBackCloses(onClose);
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    close.current?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const ask = option ? '' : askFor(card.options);
  const price = option?.price ?? card.price;
  const { pack, count, material } = card.facts;
  // Only what decides it; everything else is under the photo once it is opened.
  const lines = [pack && (count ? `${t(pack)} (${t(count)})` : t(pack)), t(material), delivery.freeFrom > 0 ? t('Cash on delivery, {0} cheezon par free', delivery.freeFrom) : t('Cash on delivery')].filter(Boolean);
  const add = () => {
    if (ask) { setMissing(true); picker.current?.scrollIntoView({ block: 'nearest' }); return; }
    addToCart(card, option);
    onClose();
  };
  return (
    <div role="dialog" dir={t.lang === 'ur' ? 'rtl' : 'ltr'} aria-label={`${t('Details')}: ${t.title(plainName(card.title))}`} className={`tag-open on-night ${inline ? 'relative max-h-[86dvh] w-[calc(100%-1.5rem)]' : 'absolute inset-x-3 top-3 z-10 max-h-[calc(100%+3rem)]'} mx-auto flex max-w-[400px] flex-col rounded-[20px] bg-ink/95 text-white shadow-[0_26px_50px_-14px_rgba(0,0,0,.8)] backdrop-blur-sm`}>
      <span aria-hidden="true" className={`${hole} top-2.5`} />
      <button ref={close} type="button" onClick={onClose} aria-label={t('Details band karein')} className="absolute end-2 top-2 z-10 grid size-10 place-items-center rounded-full border border-white/30 bg-ink"><X size={20} aria-hidden="true" /></button>
      <div className="no-bar min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-7">
        <h2 className="px-7 text-center font-display text-[1.5rem] leading-[1.06] [text-wrap:balance]">{t.title(plainName(card.title))}</h2>
        <p className="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-2.5">
          <span className="text-[1.4rem] font-extrabold tabular-nums leading-none text-genda">{rupees(price)}</span>
          {card.was > 0 && <s className="tabular-nums text-white/70"><span className="sr-only">{t('pehle')} </span>{rupees(card.was)}</s>}
          <Abroad rupees={price} className="text-sm text-white/80" />
        </p>
        {card.box ? <BoxInside lines={card.box.inside} dark className="mt-2.5" /> : <ul className="mx-auto mt-2.5 w-fit max-w-full space-y-1 text-[.92rem] leading-snug">
          {lines.map((line) => <li key={line} className="flex gap-2.5"><span aria-hidden="true" className="mt-[.42em] size-1.5 shrink-0 rounded-full bg-genda" />{line}</li>)}
        </ul>}
        {(card.options.length > 1 || card.options[0]?.short) && (
          <div ref={picker} className="mt-3"><OptionPicker options={card.options} value={option} missing={missing} compact centred dark onChange={(next) => { setOption(next); setMissing(false); }} /></div>
        )}
      </div>
      <div className="flex items-center gap-2 p-3">
        <Ask card={card} className="min-h-[48px] rounded-full border border-white/35 px-3 text-[.84rem]" />
        {card.stock < 1
          ? <p className="flex-1 text-center font-bold text-white/80">{t('Khatam ho gayi')}</p>
          : <button type="button" onClick={add} className="btn min-w-0 flex-1 whitespace-nowrap bg-genda !gap-1.5 !px-2 text-ink">{t(ask) || <><ShoppingBag size={18} aria-hidden="true" /> {t('Add to Cart')}</>}</button>}
      </div>
    </div>
  );
}

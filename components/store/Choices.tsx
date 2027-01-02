'use client';

import { Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { choicesFor } from '@/lib/pick';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import Photo from './Photo';
import { useT } from './Lang';

const isColour = (card: Card) => Boolean(card.family?.key.startsWith('rang'));
const headingOf = (card: Card) => (card.box ? (card.box.kind === 'metal' ? 'Kaun sa metal box?' : 'Kaun sa kaanch ka box?') : isColour(card) ? 'Kaun sa rang?' : 'Kaun sa kangan set?');

type Props = { card: Card; onPick: (card: Card) => void; /** Colours stand over the sizes; boxes and kangan sets under the order button. */ place: 'top' | 'below'; className?: string };

/** Everything else of its kind as a choice, each with its own photo and name: another deal box, kangan set or colour. */
export default function Choices({ card, onPick, place, className = '' }: Props) {
  const t = useT();
  const [all, setAll] = useState(cardsNow);
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => { if (!all) loadCards().then(setAll).catch(() => undefined); }, [all]);
  const list = useMemo(() => {
    const found = choicesFor(all ?? [card], card);
    return found.some((item) => item.id === card.id) ? found : [card, ...found];
  }, [all, card]);

  // The chosen one stands in the middle of the row.
  useEffect(() => {
    const node = row.current, chosen = node?.querySelector<HTMLElement>('[aria-checked=true]')?.parentElement;
    if (node && chosen && !open) node.scrollTo({ left: chosen.offsetLeft - (node.clientWidth - chosen.offsetWidth) / 2, behavior: 'instant' });
  }, [card.id, list, open]);

  const colour = isColour(card);
  if ((!card.box && !card.family) || list.length < 2 || (place === 'top') !== colour) return null;
  const heading = headingOf(card);
  // Where they do not all cost the same, each says its price.
  const priced = new Set(list.map((item) => item.price)).size > 1;
  const pick = (item: Card) => { setOpen(false); if (item.id !== card.id) onPick(item); };
  const nameOf = (item: Card) => (item.box ? t.title(item.box.name) : colour ? t(item.family!.name) : t.title(item.family!.name));
  const button = (item: Card) => ({ type: 'button' as const, role: 'radio', 'aria-checked': item.id === card.id, 'aria-label': `${nameOf(item)}: ${t.title(item.title)}, ${rupees(item.price)}`, onClick: () => pick(item) });

  // Colours are low and wide, so that the price and the sizes stay on the same screen.
  if (colour) return (
    <section aria-label={t(heading)} className={`pt-2 ${className}`}>
      <h3 className="px-4 text-[.92rem] font-bold leading-tight">{t(heading)}</h3>
      <ul ref={row} role="radiogroup" aria-label={t(heading)} className="no-bar relative mt-1.5 flex gap-2 overflow-x-auto px-4">
        {list.map((item) => {
          const on = item.id === card.id;
          return (
            <li key={item.id} className="shrink-0">
              <button {...button(item)} className={`flex h-[50px] items-center gap-2 overflow-hidden rounded-[14px] border-2 bg-white pe-3 text-[.86rem] font-bold ${on ? 'border-mor text-mor-dark' : 'border-line'}`}>
                <span className="block size-[46px] shrink-0"><Photo src={item.photo} alt="" ratio={1} className="h-full !bg-transparent" /></span>{nameOf(item)}{on && <Check size={15} strokeWidth={3} aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
  return (
    <section aria-label={t(heading)} className={`pt-3 ${className}`}>
      <div className="flex items-center justify-between gap-3 px-4">
        <h3 className="font-bold">{t(heading)}</h3>
        {list.length > 4 && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-my-2 min-h-[44px] shrink-0 text-[.9rem] font-bold text-mor underline underline-offset-4">{open ? t('Band karein') : t('Sab {0} dekhein', list.length)}</button>}
      </div>
      <ul ref={row} role="radiogroup" aria-label={t(heading)} className={`no-bar relative mt-1.5 gap-2 px-4 pb-1 ${open ? 'grid grid-cols-4' : 'flex overflow-x-auto'}`}>
        {list.map((item) => {
          const on = item.id === card.id;
          return (
            <li key={item.id} className={open ? '' : 'w-[78px] shrink-0'}>
              <button {...button(item)} className={`flex h-full w-full flex-col overflow-hidden rounded-[14px] border-2 bg-white text-center ${on ? 'border-mor' : 'border-line'}`}>
                <span className="relative block p-1"><Photo src={item.photo} alt="" ratio={1} className="rounded-[9px] !bg-transparent" />{on && <span className="absolute end-1 top-1 grid size-5 place-items-center rounded-full bg-mor text-white"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}</span>
                <span className={`block px-1 text-[.72rem] font-bold leading-[1.15] ${on ? 'text-mor-dark' : ''}`}>{nameOf(item)}</span>
                <span className="mt-auto block px-1 pb-1.5 pt-0.5 text-[.72rem] font-semibold tabular-nums leading-none text-muted">{priced && rupees(item.price)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

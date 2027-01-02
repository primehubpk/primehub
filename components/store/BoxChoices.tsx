'use client';

import { Check } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { boxesOf } from '@/lib/pick';
import type { Card } from '@/lib/types';
import Photo from './Photo';
import { useT } from './Lang';

/** "Kaun sa box?": every other deal box of the same kind as a choice, with its own photo and name. */
export default function BoxChoices({ card, onPick }: { card: Card; onPick: (card: Card) => void }) {
  const t = useT();
  const [all, setAll] = useState(cardsNow);
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLUListElement>(null);
  useEffect(() => { if (!all) loadCards().then(setAll).catch(() => undefined); }, [all]);
  const kind = card.box?.kind;
  const boxes = useMemo(() => {
    const list = kind ? boxesOf(all ?? [card], kind) : [];
    return list.some((item) => item.id === card.id) ? list : [card, ...list];
  }, [all, card, kind]);

  // The chosen box stands in the middle of the row.
  useEffect(() => {
    const node = row.current, chosen = node?.querySelector<HTMLElement>('[aria-checked=true]')?.parentElement;
    if (node && chosen && !open) node.scrollTo({ left: chosen.offsetLeft - (node.clientWidth - chosen.offsetWidth) / 2, behavior: 'instant' });
  }, [card.id, boxes, open]);

  if (!card.box || boxes.length < 2) return null;
  return (
    <section aria-label={t('Kaun sa box?')} className="pt-3">
      <div className="flex items-center justify-between gap-3 px-4">
        <h3 className="font-bold">{kind === 'metal' ? t('Kaun sa metal box?') : t('Kaun sa kaanch ka box?')}</h3>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-my-2 min-h-[44px] shrink-0 text-[.9rem] font-bold text-mor underline underline-offset-4">{open ? t('Band karein') : t('Sab {0} dekhein', boxes.length)}</button>
      </div>
      <ul ref={row} role="radiogroup" aria-label={t('Box')} className={`no-bar relative mt-1.5 gap-2 px-4 pb-1 ${open ? 'grid grid-cols-4' : 'flex overflow-x-auto'}`}>
        {boxes.map((item) => {
          const on = item.id === card.id;
          return (
            <li key={item.id} className={open ? '' : 'w-[78px] shrink-0'}>
              <button type="button" role="radio" aria-checked={on} aria-label={`${t.title(item.box?.name ?? '')}: ${t.title(item.title)}`} onClick={() => { setOpen(false); if (!on) onPick(item); }} className={`flex h-full w-full flex-col overflow-hidden rounded-[14px] border-2 bg-white text-center ${on ? 'border-mor' : 'border-line'}`}>
                <span className="relative block p-1"><Photo src={item.photo} alt="" ratio={1} className="rounded-[9px] !bg-transparent" />{on && <span className="absolute end-1 top-1 grid size-5 place-items-center rounded-full bg-mor text-white"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}</span>
                <span className={`block px-1 pb-1.5 text-[.72rem] font-bold leading-[1.15] ${on ? 'text-mor-dark' : ''}`}>{t.title(item.box?.name ?? '')}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

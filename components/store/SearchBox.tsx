'use client';

import { Camera, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePath } from '@/lib/path';
import { useEffect, useMemo, useRef, useState } from 'react';
import { typedNumber, useNumbers } from '@/lib/adminNumbers';
import { loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { searchCards } from '@/lib/search';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { useUi } from '@/lib/ui';
import Photo from './Photo';
import { productPath } from './ProductCard';
import { useT } from './Lang';

/** Search at the top of every page. The names of real designs take turns in it until she types. */
export default function SearchBox({ names }: { names: string[] }) {
  const t = useT();
  const path = usePath();
  const router = useRouter();
  const query = useUi((state) => state.query);
  const numbers = useNumbers((state) => state.numbers);
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const [cards, setCards] = useState<Card[] | null>(null);
  const box = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const onShop = path === '/shop';

  useEffect(() => {
    if (query || names.length < 2) return;
    const timer = setInterval(() => { if (!document.hidden) setAt((now) => (now + 1) % names.length); }, 3400);
    return () => clearInterval(timer);
  }, [query, names.length]);

  // A tap anywhere else puts the suggestions away.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  const words = query.trim();
  const hints = useMemo(() => {
    if (!cards || words.length < 2 && !typedNumber(words)) return [];
    const no = numbers ? typedNumber(words) : 0;
    return (no ? cards.filter((card) => numbers?.[card.id] === no) : searchCards(cards, words)).slice(0, 6);
  }, [cards, words, numbers]);

  const type = (value: string) => {
    useUi.setState({ query: value });
    setOpen(true);
    if (!cards) loadCards().then(setCards).catch(() => undefined);
  };
  const go = () => {
    setOpen(false);
    input.current?.blur();
    if (!onShop) router.push(words ? `/shop?q=${encodeURIComponent(words)}` : '/shop');
  };

  return (
    <form ref={box} role="search" onSubmit={(event) => { event.preventDefault(); go(); }} className="relative min-w-0 flex-1 md:max-w-md">
      <div className="flex h-11 items-center rounded-full border border-ink/20 bg-white focus-within:border-mor focus-within:ring-2 focus-within:ring-mor/25">
        <button type="submit" aria-label={t('Search karein')} className="grid h-full w-8 shrink-0 ps-1 place-items-center"><Search size={18} aria-hidden="true" /></button>
        <div className="relative h-full min-w-0 flex-1">
          <input
            ref={input}
            id="search"
            type="search"
            value={query}
            onChange={(event) => type(event.target.value)}
            onFocus={() => { if (words) type(query); }}
            autoComplete="off"
            enterKeyHint="search"
            aria-label={t('Naam se cheez dhoondein')}
            className="h-full w-full bg-transparent text-[.95rem] outline-none [&::-webkit-search-cancel-button]:hidden"
          />
          {!query && <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center overflow-hidden text-[.86rem] text-muted md:text-[.95rem]"><span key={at} className="name-in truncate">{names[at] ? t.title(names[at]) : t('Naam likhein')}</span></span>}
        </div>
        {query
          ? <button type="button" onClick={() => { useUi.setState({ query: '' }); input.current?.focus(); }} aria-label={t('Search saaf karein')} className="grid h-full w-10 shrink-0 place-items-center text-muted"><X size={19} aria-hidden="true" /></button>
          : <button type="button" onClick={() => useUi.getState().setPhotoSearch(true)} aria-label={t('Photo se dhoondein')} className="grid h-full w-9 shrink-0 place-items-center text-mor"><Camera size={20} aria-hidden="true" /></button>}
      </div>
      {open && !onShop && hints.length > 0 && (
        <ul aria-label={t('Milti julti cheezein')} className="absolute -start-12 end-[-3.5rem] top-[calc(100%+8px)] z-10 overflow-hidden rounded-2xl bg-white shadow-[0_24px_50px_-16px_rgba(60,25,15,.45)] ring-1 ring-line md:start-0 md:end-0">
          {hints.map((card) => (
            <li key={card.id} className="border-b border-line last:border-0">
              <Link href={productPath(card.id)} onClick={() => { useMine.getState().search(words); setOpen(false); }} className="flex items-center gap-3 px-3 py-2 hover:bg-blush">
                <Photo src={card.photo} alt="" ratio={1} className="!w-12 shrink-0 rounded-lg" />
                <span className="line-clamp-2 min-w-0 flex-1 text-[.9rem] leading-tight">{t.title(card.title)}</span>
                <strong className="shrink-0 text-sm tabular-nums">{rupees(card.price)}</strong>
              </Link>
            </li>
          ))}
          <li><button type="submit" className="w-full px-3 py-3 text-start font-bold text-mor">{t('Sab nateeje dekhein')}</button></li>
        </ul>
      )}
    </form>
  );
}

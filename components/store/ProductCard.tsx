'use client';

import Link from 'next/link';
import { useState } from 'react';
import { plainName } from '@/lib/details';
import { useMine } from '@/lib/mine';
import { askFor } from '@/lib/options';
import { productPath } from '@/lib/site';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { addToCart, openOrder } from '@/lib/ui';
import Ask from './Ask';
import DesignNo from './DesignNo';
import Framed from './Framed';
import Photo from './Photo';
import Price from './Price';

export { productPath };

/** Rows of the photo wall this card's photo needs (see .wall in globals.css). */
export const photoRows = (ratio: number) => Math.round(40 / ratio);

const tag = 'rounded-full px-[7px] py-1 text-[.7rem] font-bold leading-none';
const chip = 'grid h-9 min-w-0 flex-1 place-items-center rounded-[11px] border text-[.82rem] font-bold tabular-nums transition-colors';

/** The sizes a customer can tap on the card itself: only where there is more than one. */
export const sizesOf = (card: Card) => (new Set(card.options.map((option) => option.short)).size > 1 ? card.sizes : []);
/** The one line of words under the price: how many, or the only size there is. */
const wordsOf = (card: Card) => card.facts.pack || (card.sizes.length === 1 ? (/^[\d.]+$/.test(card.sizes[0]) ? `Size ${card.sizes[0]}` : card.sizes[0]) : '');

/**
 * Nothing lies on the photo: everything stands under it. The photo and the name open the order box
 * (the link stays for Google and for a new tab); a tapped size can go into the cart right here. In a
 * row, `frame` gives every photo the same box, so the row stays level; the photo inside is still whole.
 */
export default function ProductCard({ card, eager = false, frame, tags = true }: { card: Card; eager?: boolean; frame?: number; tags?: boolean }) {
  const mySize = useMine((state) => state.size);
  const [picked, setPicked] = useState('');
  const sizes = sizesOf(card);
  const size = picked || (sizes.includes(mySize) ? mySize : '');
  const fitting = card.options.filter((option) => option.short === size && option.stock > 0);
  const words = wordsOf(card);
  const ask = size ? '' : askFor(card.options);

  const open = (event: React.MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    openOrder(card, { size: size || undefined });
  };
  const add = () => {
    if (!card.options.length || card.options.length === 1) addToCart(card, card.options[0] ?? null);
    else if (size && fitting.length === 1) { addToCart(card, fitting[0]); setPicked(''); }
    else openOrder(card, { size: size || undefined });
  };
  const link = { href: productPath(card.id), prefetch: false, onClick: open, 'data-order': '' };
  return (
    <article className={`relative flex flex-col text-center ${frame ? 'h-full' : ''}`}>
      <Link {...link} className="group block overflow-hidden rounded-[20px]">
        {frame
          ? <Framed src={card.photo} alt={card.title} ratio={card.ratio} frame={frame} eager={eager} />
          : <Photo src={card.photo} alt={card.title} ratio={card.ratio} eager={eager} className="transition-transform duration-700 ease-out group-hover:scale-[1.02]" />}
      </Link>
      <DesignNo id={card.id} />
      <h3 className="mt-2.5 line-clamp-2 px-1 text-[.9rem] leading-[1.25] text-ink/85">
        <Link {...link}>{plainName(card.title)}</Link>
      </h3>
      <Price price={card.price} was={card.was} centred />
      {tags && hasTags(card) && (
        <p className="mt-1.5 flex items-center justify-center gap-1 whitespace-nowrap">
          {card.fresh ? <span className={`${tag} bg-mor-wash text-mor-dark`}>NEW</span> : <span className={`${tag} bg-[#FFF0DC] text-[#8A4B00] max-[345px]:hidden`}>{Math.round((1 - card.price / card.was) * 100)}% OFF</span>}
          {card.was > 0 && <span className={`${tag} bg-gulabi text-white`}>{rupees(card.was - card.price)} bachat</span>}
        </p>
      )}
      {words && <p className="mt-1.5 truncate text-[.8rem] font-semibold leading-[1.1]">{words}</p>}
      <div className="mt-auto pt-2">
        {card.stock < 1
          ? <p className="grid min-h-[44px] place-items-center rounded-full bg-line/70 text-sm font-bold text-muted">Khatam ho gayi</p>
          : (
            <>
              {sizes.length > 0 && (
                <div role="group" aria-label="Size" className="mb-2 flex gap-1">
                  {sizes.map((item) => <button key={item} type="button" aria-label={`Size ${item}: ${card.title}`} aria-pressed={item === size} onClick={() => setPicked(item)} className={`${chip} ${item === size ? 'border-ink bg-ink text-white' : 'border-ink/20 bg-white hover:border-ink'}`}>{item}</button>)}
                </div>
              )}
              <button type="button" onClick={add} aria-label={`${ask || 'Add to Cart'}: ${card.title}`} className={`min-h-[44px] w-full whitespace-nowrap rounded-full border text-[.92rem] font-bold transition-colors active:scale-[.98] ${size ? 'border-mor bg-mor text-white' : 'border-mor/40 bg-white text-mor hover:bg-mor hover:text-white'}`}>{ask || 'Add to Cart'}</button>
            </>
          )}
        <Ask card={card} className="min-h-[40px] w-full text-[.84rem] text-ink/80 hover:text-mor" />
      </div>
    </article>
  );
}

export const hasTags = (card: Card) => card.was > 0 || card.fresh;

export function Wall({ cards, eagerCount = 0 }: { cards: Card[]; eagerCount?: number }) {
  return (
    <div className="wall-box">
      <ul className="wall">
        {cards.map((card, index) => (
          <li key={card.id} className={[hasTags(card) && 'sale', wordsOf(card) && 'worded', sizesOf(card).length > 0 && 'sized'].filter(Boolean).join(' ') || undefined} style={{ '--ph': photoRows(card.ratio) } as React.CSSProperties}>
            <ProductCard card={card} eager={index < eagerCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

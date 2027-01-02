'use client';

import Link from 'next/link';
import { useState } from 'react';
import { plainName } from '@/lib/details';
import { useMine } from '@/lib/mine';
import { askFor, hasColours } from '@/lib/options';
import { productPath } from '@/lib/site';
import { isBangleSize, sizeSpan } from '@/lib/sizes';
import type { Card } from '@/lib/types';
import { addToCart, openOrder } from '@/lib/ui';
import Ask from './Ask';
import DesignNo from './DesignNo';
import { SmallTag } from './DetailTag';
import Photo from './Photo';
import Price from './Price';
import { SizeLink } from './SizeGuide';
import { useT } from './Lang';

export { productPath };

/** Rows of the photo wall this card's photo needs (see .wall in globals.css). */
export const photoRows = (ratio: number) => Math.round(40 / ratio);

const tag = 'rounded-full px-[7px] py-1 text-[.7rem] font-bold leading-none';
const chip = 'grid h-9 min-w-0 flex-1 place-items-center rounded-[11px] border text-[.82rem] font-bold tabular-nums transition-colors';

/** The sizes a customer can tap on the card itself: only where there is more than one. */
export const sizesOf = (card: Card) => (new Set(card.options.map((option) => option.short)).size > 1 ? card.sizes : []);
/** Ladies and kids sizes together do not fit beside each other on a phone. */
const twoRows = (card: Card) => sizesOf(card).length > 4;
/** Whether the card has the line with "Size details". */
const sizedOf = (card: Card) => card.stock > 0 && card.sizes.some(isBangleSize);
/** The one line of words under the price: how many, or the only size there is. */
const wordsOf = (card: Card) => card.facts.pack || (card.sizes.length === 1 && !sizedOf(card) ? (/^[\d.]+$/.test(card.sizes[0]) ? `Size ${card.sizes[0]}` : card.sizes[0]) : '');

/**
 * Only the small details tag lies on the photo; everything else stands under it. The photo and the
 * name open the design (the link stays for Google and for a new tab); a tapped size can go into the
 * cart right here. In a row (`level`) all photos are equally high, each as wide as it really is, and
 * the buttons stand on one line.
 */
export default function ProductCard({ card, eager = false, level = false, tags = true }: { card: Card; eager?: boolean; level?: boolean; tags?: boolean }) {
  const t = useT();
  const mySize = useMine((state) => state.size);
  const [picked, setPicked] = useState('');
  const sizes = sizesOf(card);
  const size = picked || (sizes.includes(mySize) ? mySize : '');
  const fitting = card.options.filter((option) => option.short === size && option.stock > 0);
  const words = wordsOf(card);
  const ask = size && !hasColours(card.options) ? '' : askFor(card.options);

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
    <article data-product={card.id} className={`relative flex flex-col text-center ${level ? 'h-full' : ''}`}>
      <Link {...link} className={`group block overflow-hidden rounded-[20px] ${level ? 'level-photo grid place-items-center bg-blush' : ''}`}>
        <Photo src={card.photo} alt={t.title(card.title)} ratio={card.ratio} eager={eager} className="transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
      </Link>
      <SmallTag card={card} />
      <DesignNo id={card.id} />
      <h3 className="mt-2.5 line-clamp-2 px-1 text-[.9rem] leading-[1.25] text-ink/85">
        <Link {...link}>{t.title(plainName(card.title))}</Link>
      </h3>
      <Price price={card.price} was={card.was} centred />
      {tags && hasTags(card) && <p className="mt-1.5 flex justify-center"><span className={`${tag} ${card.was > 0 ? 'bg-gulabi text-white' : 'bg-mor-wash text-mor-dark'}`}>{card.was > 0 ? t('{0}% OFF', Math.round((1 - card.price / card.was) * 100)) : t('NEW')}</span></p>}
      {words && <p className="mt-1.5 truncate text-[.8rem] font-semibold leading-[1.1]">{t(words)}</p>}
      <div className="mt-auto pt-2">
        {card.stock < 1
          ? <p className="grid min-h-[44px] place-items-center rounded-full bg-line/70 text-sm font-bold text-muted">{t('Khatam ho gayi')}</p>
          : (
            <>
              {sizedOf(card) && (
                <p className="-mt-1 flex h-8 items-center justify-between gap-1 px-0.5 text-[.76rem]">
                  <span className="truncate font-bold">{sizes.length ? t('Size') : t(sizeSpan(card.sizes))}</span>
                  <SizeLink sizes={card.sizes} className="h-full !gap-0.5" />
                </p>
              )}
              {sizes.length > 0 && (
                <div role="group" aria-label={t('Size')} className={`mb-2 gap-1 ${twoRows(card) ? 'grid grid-cols-4' : 'flex'}`}>
                  {sizes.map((item) => <button key={item} type="button" aria-label={`${t('Size')} ${item}: ${t.title(card.title)}`} aria-pressed={item === size} onClick={() => setPicked(item === picked ? '' : item)} className={`${chip} ${item === size ? 'border-ink bg-ink text-white' : 'border-ink/20 bg-white hover:border-ink'}`}>{t(item)}</button>)}
                </div>
              )}
              <button type="button" onClick={add} aria-label={`${t(ask || 'Add to Cart')}: ${t.title(card.title)}`} className={`min-h-[44px] w-full whitespace-nowrap rounded-full border text-[.92rem] font-bold transition-colors active:scale-[.98] ${size ? 'border-mor bg-mor text-white' : 'border-mor/40 bg-white text-mor hover:bg-mor hover:text-white'}`}>{t(ask || 'Add to Cart')}</button>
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
          <li key={card.id} className={[hasTags(card) && 'sale', wordsOf(card) && 'worded', sizesOf(card).length > 0 && card.stock > 0 && 'sized', twoRows(card) && card.stock > 0 && 'twice', sizedOf(card) && 'guided'].filter(Boolean).join(' ') || undefined} style={{ '--ph': photoRows(card.ratio) } as React.CSSProperties}>
            <ProductCard card={card} eager={index < eagerCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

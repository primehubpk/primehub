'use client';

import { MessageCircleQuestion } from 'lucide-react';
import Link from 'next/link';
import { plainName } from '@/lib/details';
import { productPath } from '@/lib/site';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { quickAdd, useUi } from '@/lib/ui';
import DesignNo from './DesignNo';
import Framed from './Framed';
import Heart from './Heart';
import Photo from './Photo';
import Price from './Price';

export { productPath };

/** Rows of the photo wall this card's photo needs (see .wall in globals.css). */
export const photoRows = (ratio: number) => Math.round(40 / ratio);

const tag = 'rounded-full px-[7px] py-1 text-[.7rem] font-bold leading-none';

/**
 * Nothing lies on the photo: tags, heart and cart button all stand under it. In a row, `frame` gives
 * every photo the same box, so the row stays level; the photo inside is still whole.
 */
export default function ProductCard({ card, eager = false, frame, tags = true }: { card: Card; eager?: boolean; frame?: number; tags?: boolean }) {
  const gone = card.stock < 1;
  // "12 pieces" typed as a size says the same as the pack.
  const sizes = card.facts.pack ? card.sizes.filter((size) => !/piece/i.test(size)) : card.sizes;
  return (
    <article className={`relative flex flex-col text-center ${frame ? 'h-full' : ''}`}>
      <Link href={productPath(card.id)} prefetch={false} className="group block overflow-hidden rounded-[20px]">
        {frame
          ? <Framed src={card.photo} alt={card.title} ratio={card.ratio} frame={frame} eager={eager} />
          : <Photo src={card.photo} alt={card.title} ratio={card.ratio} eager={eager} className="transition-transform duration-700 ease-out group-hover:scale-[1.02]" />}
      </Link>
      <DesignNo id={card.id} />
      <h3 className="mt-2.5 line-clamp-2 px-1 text-[.9rem] leading-[1.25] text-ink/85">
        <Link href={productPath(card.id)} prefetch={false}>{plainName(card.title)}</Link>
      </h3>
      <Price price={card.price} was={card.was} centred />
      {tags && hasTags(card) && (
        <p className="mt-1.5 flex items-center justify-center gap-1 whitespace-nowrap">
          {card.fresh ? <span className={`${tag} bg-mor-wash text-mor-dark`}>NEW</span> : <span className={`${tag} bg-[#FFF0DC] text-[#8A4B00] max-[345px]:hidden`}>{Math.round((1 - card.price / card.was) * 100)}% OFF</span>}
          {card.was > 0 && <span className={`${tag} bg-gulabi text-white`}>{rupees(card.was - card.price)} bachat</span>}
        </p>
      )}
      {(card.facts.pack || sizes.length > 0) && (
        <p className="mt-1.5 truncate text-xs font-semibold tabular-nums leading-[1.1] text-muted">
          {card.facts.pack && <span className="text-ink">{card.facts.pack}</span>}{card.facts.pack && sizes.length > 0 && ' · '}{sizes.join('  ')}
        </p>
      )}
      <div className="mx-auto mt-auto flex w-full max-w-[250px] items-center gap-0.5 pt-2">
        {gone
          ? <p className="grid min-h-[44px] flex-1 place-items-center rounded-full bg-line/70 text-sm font-bold text-muted">Khatam ho gayi</p>
          : (
            <button type="button" onClick={() => quickAdd(card)} aria-label={`Add to Cart: ${card.title}`} className="min-h-[44px] flex-1 rounded-full border border-mor/40 bg-white whitespace-nowrap text-[.84rem] font-bold text-mor transition-colors min-[400px]:text-[.92rem] hover:bg-mor hover:text-white active:scale-[.98]">Add to Cart</button>
          )}
        <button type="button" onClick={() => useUi.setState({ asking: card })} aria-label={`Sawal poochein: ${card.title}`} className="grid h-11 w-9 shrink-0 place-items-center text-ink/75 hover:text-mor"><MessageCircleQuestion size={20} aria-hidden="true" /></button>
        <Heart id={card.id} title={card.title} className="!h-11 !w-9 text-ink/75" />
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
          <li key={card.id} className={hasTags(card) ? 'sale' : undefined} style={{ '--ph': photoRows(card.ratio) } as React.CSSProperties}>
            <ProductCard card={card} eager={index < eagerCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

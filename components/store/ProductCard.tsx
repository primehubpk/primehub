'use client';

import Link from 'next/link';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { quickAdd } from '@/lib/ui';
import Heart from './Heart';
import Photo from './Photo';
import Price from './Price';

export const productPath = (id: string) => `/product/${encodeURIComponent(id)}`;

/** Rows of the photo wall this card's photo needs (see .wall in globals.css). */
export const photoRows = (ratio: number) => Math.round(40 / ratio);

const tag = 'rounded-full px-[7px] py-1 text-[.7rem] font-bold leading-none';

/** Nothing lies on the photo: tags, heart and cart button all stand under it. */
export default function ProductCard({ card, eager = false }: { card: Card; eager?: boolean }) {
  const gone = card.stock < 1;
  return (
    <article className="relative flex h-full flex-col text-center">
      <Link href={productPath(card.id)} prefetch={false} className="group block overflow-hidden rounded-[20px]">
        <Photo src={card.photo} alt={card.title} ratio={card.ratio} eager={eager} className="transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
      </Link>
      <h3 className="mt-2.5 line-clamp-2 px-1 text-[.9rem] leading-[1.25] text-ink/85">
        <Link href={productPath(card.id)} prefetch={false}>{card.title}</Link>
      </h3>
      <Price price={card.price} was={card.was} centred />
      {hasTags(card) && (
        <p className="mt-1.5 flex items-center justify-center gap-1 whitespace-nowrap">
          {card.fresh ? <span className={`${tag} bg-mor-wash text-mor-dark`}>NEW</span> : <span className={`${tag} bg-[#FFF0DC] text-[#8A4B00] max-[345px]:hidden`}>{Math.round((1 - card.price / card.was) * 100)}% OFF</span>}
          {card.was > 0 && <span className={`${tag} bg-gulabi text-white`}>{rupees(card.was - card.price)} bachat</span>}
        </p>
      )}
      {card.sizes.length > 0 && <p className="mt-1.5 truncate text-xs font-semibold tabular-nums leading-none text-muted">{card.sizes.join('   ')}</p>}
      <div className="mx-auto mt-2 flex w-full max-w-[250px] items-center gap-1.5">
        {gone
          ? <p className="grid min-h-[44px] flex-1 place-items-center rounded-full bg-line/70 text-sm font-bold text-muted">Khatam ho gayi</p>
          : (
            <button type="button" onClick={() => quickAdd(card)} aria-label={`Add to Cart: ${card.title}`} className="min-h-[44px] flex-1 rounded-full border border-mor/40 bg-white text-[.92rem] font-bold text-mor transition-colors hover:bg-mor hover:text-white active:scale-[.98]">Add to Cart</button>
          )}
        <Heart id={card.id} title={card.title} className="border border-ink/15 bg-white" />
      </div>
    </article>
  );
}

const hasTags = (card: Card) => card.was > 0 || card.fresh;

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

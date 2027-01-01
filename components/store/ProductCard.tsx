'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { quickAdd } from '@/lib/ui';
import Heart from './Heart';
import Photo from './Photo';
import Price from './Price';

export const productPath = (id: string) => `/product/${encodeURIComponent(id)}`;

/** Rows of the photo wall this card's photo needs (see .wall in globals.css). */
export const photoRows = (ratio: number) => Math.round(40 / ratio);

const tag = 'rounded-full px-2.5 py-1 text-xs font-bold';

export default function ProductCard({ card, eager = false }: { card: Card; eager?: boolean }) {
  const gone = card.stock < 1;
  return (
    <article className="relative flex h-full flex-col text-center">
      <Link href={productPath(card.id)} prefetch={false} className="group relative block overflow-hidden rounded-[20px]">
        <Photo src={card.photo} alt={card.title} ratio={card.ratio} eager={eager} className="transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
        <span className="absolute left-2 top-2 flex flex-col items-start gap-1">
          {card.was > 0 && <span className={`${tag} bg-[#FFF0DC] text-[#8A4B00]`}>{Math.round((1 - card.price / card.was) * 100)}% OFF</span>}
          {card.fresh && <span className={`${tag} bg-mor-wash text-mor-dark`}>NEW</span>}
        </span>
        {gone && <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1.5 text-sm font-bold text-white">Khatam ho gayi</span>}
      </Link>
      <Heart id={card.id} title={card.title} className="absolute right-0.5 top-0.5 text-ink [&>svg]:box-content [&>svg]:rounded-full [&>svg]:bg-white/90 [&>svg]:p-[7px]" />
      <h3 className="mt-2.5 line-clamp-2 px-1 text-[.9rem] leading-[1.25] text-ink/85">
        <Link href={productPath(card.id)} prefetch={false}>{card.title}</Link>
      </h3>
      <Price price={card.price} was={card.was} centred />
      {card.was > 0 && <p className="mx-auto mt-1 rounded-full bg-gulabi px-3 py-1 text-xs font-bold text-white">{rupees(card.was - card.price)} bachat</p>}
      {card.sizes.length > 0 && <p className="mt-1 truncate text-xs font-semibold tabular-nums text-muted">{card.sizes.join('   ')}</p>}
      {!gone && (
        <button type="button" onClick={() => quickAdd(card)} aria-label={`Add to Cart: ${card.title}`} className="mx-auto mt-2 inline-flex min-h-[44px] w-full max-w-[210px] items-center justify-center gap-2 rounded-full border border-mor/40 bg-white text-[.92rem] font-bold text-mor transition-colors hover:bg-mor hover:text-white active:scale-[.98]">
          <ShoppingBag size={17} aria-hidden="true" /> Add to Cart
        </button>
      )}
    </article>
  );
}

export function Wall({ cards, eagerCount = 0 }: { cards: Card[]; eagerCount?: number }) {
  return (
    <div className="wall-box">
      <ul className="wall">
        {cards.map((card, index) => (
          <li key={card.id} className={card.was > 0 ? 'sale' : undefined} style={{ '--ph': photoRows(card.ratio) } as React.CSSProperties}>
            <ProductCard card={card} eager={index < eagerCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

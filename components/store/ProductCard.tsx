'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import type { Card } from '@/lib/types';
import { quickAdd } from '@/lib/ui';
import Heart from './Heart';
import Photo from './Photo';
import Price from './Price';

export const productPath = (id: string) => `/product/${encodeURIComponent(id)}`;

/** Rows of the photo wall this card's photo needs (see .wall in globals.css). */
export const photoRows = (ratio: number) => Math.round(40 / ratio);

export default function ProductCard({ card, eager = false }: { card: Card; eager?: boolean }) {
  const gone = card.stock < 1;
  return (
    <article className="relative flex h-full flex-col">
      <Link href={productPath(card.id)} prefetch={false} className="relative block overflow-hidden rounded-xl">
        <Photo src={card.photo} alt={card.title} ratio={card.ratio} eager={eager} />
        {card.deal && <span className="absolute left-0 top-3 rounded-r-full bg-rani py-1 pl-2.5 pr-3 text-xs font-bold text-white">Mega Deal</span>}
        {gone && <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1.5 text-center text-sm font-bold text-white">Khatam ho gayi</span>}
      </Link>
      <Heart id={card.id} title={card.title} className="absolute right-0.5 top-0.5 text-ink [&>svg]:box-content [&>svg]:rounded-full [&>svg]:bg-white/90 [&>svg]:p-[7px]" />
      <div className="flex min-h-0 flex-1 items-start gap-2 pt-2">
        <div className="min-w-0 flex-1">
          <Price price={card.price} was={card.was} />
          <h3 className="mt-0.5 line-clamp-2 text-[.875rem] leading-[1.25] text-ink/85">
            <Link href={productPath(card.id)} prefetch={false}>{card.title}</Link>
          </h3>
          {card.sizes.length > 0 && <p className="mt-0.5 truncate text-xs font-semibold tabular-nums text-muted">{card.sizes.join('  ')}</p>}
        </div>
        {!gone && (
          <button
            type="button"
            onClick={() => quickAdd(card)}
            aria-label={`${card.title} cart mein dalein`}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-plum text-white transition-colors hover:bg-rani active:scale-95"
          >
            <ShoppingBag size={19} aria-hidden="true" />
          </button>
        )}
      </div>
    </article>
  );
}

export function Wall({ cards, eagerCount = 0 }: { cards: Card[]; eagerCount?: number }) {
  return (
    <div className="wall-box">
      <ul className="wall">
        {cards.map((card, index) => (
          <li key={card.id} style={{ '--ph': photoRows(card.ratio) } as React.CSSProperties}>
            <ProductCard card={card} eager={index < eagerCount} />
          </li>
        ))}
      </ul>
    </div>
  );
}

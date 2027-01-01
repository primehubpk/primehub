'use client';

import { useMemo, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { dealsOf, frameOf, liveOf } from '@/lib/pick';
import type { Card } from '@/lib/types';
import ProductCard, { hasTags } from './ProductCard';

const MORE = 10;
const LISTS = { deals: dealsOf, naya: liveOf };

/**
 * One sideways row of products, all photos in one shape of box and all buttons on one line. With
 * `all` the row does not end after the first few: the rest of the list follows as the finger goes on.
 */
export function CardRow({ cards: first, name, all }: { cards: Card[]; name: string; all?: keyof typeof LISTS }) {
  const [shown, setShown] = useKept(`row-${name}`, first.length);
  const [whole, setWhole] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const cards = useMemo(() => (all && whole ? LISTS[all](whole).slice(0, shown) : first), [all, whole, shown, first]);
  const frame = frameOf(first);
  // Offer tags show only where every card has them; otherwise the cards without them get an empty gap.
  const tags = first.every(hasTags);
  const onScroll = (event: React.UIEvent<HTMLUListElement>) => {
    const row = event.currentTarget;
    if (!all || row.scrollLeft + row.clientWidth * 3 < row.scrollWidth) return;
    if (!whole) void loadCards().then((list) => { setWhole(list); setShown((count) => count + MORE); }).catch(() => undefined);
    else if (shown < LISTS[all](whole).length && cards.length >= shown) setShown(shown + MORE);
  };
  return (
    <ul data-keep={`row-${name}`} onScroll={onScroll} className="no-bar -mx-4 mt-5 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scroll-padding:16px] md:mx-0 md:gap-5 md:px-0">
      {cards.map((card) => <li key={card.id} className="w-[44vw] max-w-[210px] shrink-0 snap-start"><ProductCard card={card} frame={frame} tags={tags} /></li>)}
    </ul>
  );
}

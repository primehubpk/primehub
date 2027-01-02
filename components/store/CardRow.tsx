'use client';

import { useMemo, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { liveOf } from '@/lib/pick';
import type { Card } from '@/lib/types';
import ProductCard, { hasTags } from './ProductCard';

const MORE = 10;

/**
 * One sideways row of products, all photos equally high and all buttons on one line. With `all` the
 * row does not end after the first few: that list follows as the finger goes on.
 */
export function CardRow({ cards: first, name, all, offers = true, children }: { cards: Card[]; name: string; /** Whether the offer tag may show. */ offers?: boolean; /** The whole list the row is the beginning of. */ all?: (cards: Card[]) => Card[]; /** A last place in the row. */ children?: React.ReactNode }) {
  const [shown, setShown] = useKept(`row-${name}`, first.length);
  const [every, setEvery] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const whole = useMemo(() => (all && every ? all(every) : null), [all, every]);
  const cards = whole ? whole.slice(0, shown) : first;
  // The offer tag shows only where every card has one; otherwise the cards without it get an empty gap.
  const tags = offers && first.every(hasTags);
  const onScroll = (event: React.UIEvent<HTMLUListElement>) => {
    const row = event.currentTarget;
    if (!all || Math.abs(row.scrollLeft) + row.clientWidth * 3 < row.scrollWidth) return;
    if (!whole) void loadCards().then((list) => { setEvery(list); setShown((count) => count + MORE); }).catch(() => undefined);
    else if (shown < whole.length && cards.length >= shown) setShown(shown + MORE);
  };
  return (
    <ul data-keep={`row-${name}`} onScroll={onScroll} className="card-row no-bar -mx-4 mt-5 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scroll-padding:16px] md:mx-0 md:gap-5 md:px-0">
      {cards.map((card) => <li key={card.id} className="shrink-0 snap-start" style={{ '--r': card.ratio } as React.CSSProperties}><ProductCard card={card} level tags={tags} /></li>)}
      {children && (!whole || cards.length >= whole.length) && <li className="grid w-[150px] shrink-0 place-items-center">{children}</li>}
    </ul>
  );
}

/** Everything in stock, the newest first. */
export const NewRow = ({ cards }: { cards: Card[] }) => <CardRow name="naya" all={liveOf} cards={cards} />;

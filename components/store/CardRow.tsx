'use client';

import { useEffect, useRef, useState } from 'react';
import { loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import type { Card } from '@/lib/types';
import ProductCard from './ProductCard';

/** One sideways row of products; each photo keeps its own shape. */
export function CardRow({ cards }: { cards: Card[] }) {
  return (
    <ul className="no-bar -mx-4 mt-6 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scroll-padding:16px] md:mx-0 md:gap-5 md:px-0">
      {cards.map((card) => <li key={card.id} className="w-[44vw] max-w-[210px] shrink-0 snap-start"><ProductCard card={card} /></li>)}
    </ul>
  );
}

/** What she opened lately. The list is fetched only when this part comes near the screen. */
export function SeenRow({ except = '' }: { except?: string }) {
  const seen = useMine((state) => state.seen);
  const [cards, setCards] = useState<Card[]>([]);
  const place = useRef<HTMLDivElement>(null);
  const ids = seen.filter((id) => id !== except);
  const enough = ids.length > 1;

  useEffect(() => {
    if (!enough || !place.current) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      loadCards().then(setCards).catch(() => undefined);
    }, { rootMargin: '600px' });
    watch.observe(place.current);
    return () => watch.disconnect();
  }, [enough]);

  const list = ids.map((id) => cards.find((card) => card.id === id)).filter((card): card is Card => Boolean(card));
  return (
    <div ref={place}>
      {list.length > 1 && (
        <section aria-labelledby="dekhi" className="wrap mt-14 md:mt-24">
          <h2 id="dekhi" className="heading lined">Aap ne abhi dekhi thein</h2>
          <CardRow cards={list} />
        </section>
      )}
    </div>
  );
}

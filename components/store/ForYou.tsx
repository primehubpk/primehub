'use client';

import { useEffect, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { forYou } from '@/lib/pick';
import type { Card } from '@/lib/types';
import { CardRow } from './CardRow';

const SIZE = 24;
const mineNow = () => { const { seen, searched } = useMine.getState(); return { seen, searched }; };

/** What this customer searched for and looked at leads the row; a new visitor sees the offers. */
export default function ForYou({ first }: { first: Card[] }) {
  // Coming back, the very same row stands there: nothing moves under her finger.
  const [cards, setCards] = useKept('foryou', first);
  const [hers, setHers] = useKept('foryou-hers', false);
  const [back] = useState(isReturning);
  useEffect(() => {
    if (back) return;
    // The phone's memory is read just after the page opens, so this waits for it.
    const look = () => {
      const mine = mineNow();
      if (!mine.seen.length && !mine.searched.length) return;
      setHers(true);
      void loadCards().then((all) => setCards(forYou(all, mine, SIZE))).catch(() => undefined);
    };
    if (useMine.persist.hasHydrated()) look();
    return useMine.persist.onFinishHydration(look);
  }, [back, setCards, setHers]);
  if (cards.length < 3) return null;
  return (
    <section aria-labelledby="foryou" className="wrap mt-9 md:mt-16">
      <h2 id="foryou" className="heading lined">For You</h2>
      <p className="mt-2 text-[.92rem] text-muted">{hers ? 'Jo aap ne dekha ya search kiya, us ke hisaab se' : 'Aaj ki khaas offers'}</p>
      <CardRow name="foryou" cards={cards} offers={false} />
    </section>
  );
}

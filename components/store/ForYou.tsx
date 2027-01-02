'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { forYou } from '@/lib/pick';
import type { Card } from '@/lib/types';
import { CardRow } from './CardRow';
import { useT } from './Lang';

const SIZE = 24;
const mineNow = () => { const { seen, searched } = useMine.getState(); return { seen, searched }; };

/** What this customer searched for and looked at leads the row; a new visitor sees the offers. */
export default function ForYou({ first }: { first: Card[] }) {
  const t = useT();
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
      <div className="flex items-end justify-between gap-4">
        <h2 id="foryou" className="heading lined">{t('For You')}</h2>
        <Link href="/for-you" className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">{t('Sab dekhein')}</Link>
      </div>
      <p className="mt-2 text-[.92rem] text-muted">{hers ? t('Jo aap ne dekha ya search kiya, us ke hisaab se') : t('Aaj ki khaas offers')}</p>
      {/* A new list is a new row: the browser would keep hold of the first card of the old one and open the row in its middle. */}
      <CardRow key={cards[0].id} name="foryou" cards={cards} offers={false}>
        <Link href="/for-you" className="grid min-h-[56px] place-items-center rounded-2xl px-4 text-center font-bold text-mor underline underline-offset-4">{t('Sab dekhein')}</Link>
      </CardRow>
    </section>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { forYou } from '@/lib/pick';
import type { Card } from '@/lib/types';
import Endless from './Endless';
import { useT } from './Lang';
import { Wall } from './ProductCard';

const SIZE = 60;

/** The whole For You list: what "See All" beside the row on the home page opens. */
export default function ForYouPage({ first }: { first: Card[] }) {
  const t = useT();
  const [cards, setCards] = useKept('foryou-all', first);
  const [back] = useState(isReturning);
  useEffect(() => {
    if (back) return;
    const look = () => { const { seen, searched } = useMine.getState(); void loadCards().then((all) => setCards(forYou(all, { seen, searched }, SIZE))).catch(() => undefined); };
    if (useMine.persist.hasHydrated()) look();
    return useMine.persist.onFinishHydration(look);
  }, [back, setCards]);
  return (
    <>
      <div className="wrap mt-4 md:mt-8">
        <h1 className="heading">{t('For You')}</h1>
        <p className="mb-5 mt-2 text-[.92rem] text-muted">{t('Aap ki pasand aur aaj ki khaas offers')}</p>
        <Wall cards={cards} eagerCount={4} />
      </div>
      <Endless onlyAll without={cards.map((card) => card.id)} />
    </>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { loadCards } from '@/lib/catalogClient';
import type { SavedLine } from '@/lib/cart';
import type { Card } from '@/lib/types';
import { CardRow } from './CardRow';
import { useT } from './Lang';

/** While delivery is not free yet: a few low priced pieces that fit the sizes already in the cart. */
export default function AddOns({ lines, left }: { lines: SavedLine[]; left: number }) {
  const t = useT();
  const [all, setAll] = useState<Card[]>([]);
  useEffect(() => { loadCards().then(setAll).catch(() => undefined); }, []);
  const inCart = new Set(lines.map((line) => line.id));
  const sizes = new Set(lines.map((line) => line.short).filter(Boolean));
  const cards = all
    .filter((card) => card.stock > 0 && !inCart.has(card.id) && (!sizes.size || !card.sizes.length || card.sizes.some((size) => sizes.has(size))))
    .sort((a, b) => a.price - b.price)
    .slice(0, 12);
  if (!cards.length) return null;
  return (
    <section aria-labelledby="aur" className="mt-8">
      <h2 id="aur" className="font-display text-2xl">{t('{0} aur le lein, delivery free', left)}</h2>
      <CardRow name="addons" cards={cards} />
    </section>
  );
}

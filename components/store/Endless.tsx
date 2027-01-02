'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { inCategory } from '@/lib/catalog';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { forHer, similarTo } from '@/lib/pick';
import type { Card } from '@/lib/types';
import { Wall } from './ProductCard';
import { useT } from './Lang';

type Props = {
  /** The design the page is about: what is most like it comes first. */
  like?: Pick<Card, 'id' | 'title' | 'category' | 'price'>;
  /** Designs, or a whole kind, that the page has already shown. */
  without?: string[];
  withoutCategory?: string;
  /** Leaves out "Aap ke liye", for pages that have it already. */
  onlyAll?: boolean;
};

const PAGE = 24;

/** No page ends with a product: designs like it, then what suits her, then everything else. */
export default function Endless({ like, without, withoutCategory, onlyAll = false }: Props) {
  const t = useT();
  const [cards, setCards] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const [near, setNear] = useKept('near', false);
  const [shown, setShown] = useKept('more', PAGE);
  const place = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const seen = useMine((state) => state.seen), size = useMine((state) => state.size);
  // What she looks at while reading this page must not reshuffle the rows under her finger.
  const [mine, setMine] = useKept('mine', { seen, size });
  const settled = useRef(near);

  useEffect(() => {
    if (!place.current) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      const now = useMine.getState();
      if (!settled.current) setMine({ seen: now.seen, size: now.size });
      setNear(true);
      loadCards().then(setCards).catch(() => undefined);
    }, { rootMargin: '900px' });
    watch.observe(place.current);
    return () => watch.disconnect();
  }, [setMine, setNear]);

  const parts = useMemo(() => {
    if (!cards) return null;
    const used = new Set([...(without ?? []), ...(like ? [like.id] : [])]);
    const take = (list: Card[]) => { list.forEach((card) => used.add(card.id)); return list; };
    const left = () => cards.filter((card) => card.stock > 0 && !used.has(card.id) && !(withoutCategory && inCategory(card, withoutCategory)));
    const similar = like ? take(similarTo(left(), like, 12)) : [];
    const her = onlyAll ? [] : take(forHer(left(), mine, 12));
    return { similar, her, rest: left() };
  }, [cards, like, without, withoutCategory, onlyAll, mine]);

  const more = Boolean(parts && shown < parts.rest.length);
  useEffect(() => {
    const node = end.current;
    if (!node || !more) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((count) => count + PAGE); }, { rootMargin: '1200px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [more, shown, setShown]);

  return (
    <div ref={place} className="wrap min-h-[40vh]">
      {near && !parts && <p className="py-16 text-center text-muted">{t('Aur design aa rahe hain...')}</p>}
      {parts && (
        <>
          <Part id="isi" title={t('Isi se milte julte')} cards={parts.similar} />
          <Part id="apke" title={t('Aap ke liye')} cards={parts.her} />
          <Part id="sab" title={t('Poori collection')} cards={parts.rest.slice(0, shown)} />
          {more && <div ref={end} className="py-8 text-center text-muted">{t('Aur aa rahi hain...')}</div>}
        </>
      )}
    </div>
  );
}

function Part({ id, title, cards }: { id: string; title: string; cards: Card[] }) {
  if (!cards.length) return null;
  return (
    <section aria-labelledby={id} className="pt-9 md:pt-14">
      <h2 id={id} className="heading lined mb-5">{title}</h2>
      <Wall cards={cards} />
    </section>
  );
}

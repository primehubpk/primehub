'use client';

import { useMemo, useState } from 'react';
import { inCategory } from '@/lib/catalog';
import { loadCards } from '@/lib/catalogClient';
import { similarTo } from '@/lib/pick';
import type { Card } from '@/lib/types';
import Stage from './Stage';

type Tag = { slug: string; label: string };

/** The top of the home page: a kind is chosen above, and its designs are seen and bought right here. */
export default function HomeStage({ first, tags }: { first: Card[]; tags: Tag[] }) {
  const [tag, setTag] = useState('');
  const [all, setAll] = useState<Card[] | null>(null);
  const [shown, setShown] = useState<Card>(first[0]);
  const [waiting, setWaiting] = useState(false);

  const list = useMemo(() => (all && tag !== '' ? all.filter((card) => card.stock > 0 && (tag === 'all' || inCategory(card, tag))) : first), [all, first, tag]);
  const like = useMemo(() => similarTo(all ?? first, shown, 12), [all, first, shown]);

  const choose = async (slug: string) => {
    setTag(slug);
    setWaiting(true);
    const cards = all ?? await loadCards().catch(() => null);
    setWaiting(false);
    if (!cards) return;
    setAll(cards);
    const next = cards.find((card) => card.stock > 0 && (slug === 'all' || inCategory(card, slug)));
    if (next) setShown(next);
  };
  const past = (by: 1 | -1) => {
    if (!all) void loadCards().then(setAll).catch(() => undefined);
    const at = list.findIndex((card) => card.id === shown.id);
    setShown(list[(at + by + list.length) % list.length]);
  };

  const chip = (slug: string, label: string, className = '') => (
    <button key={slug} type="button" aria-pressed={tag === slug} onClick={(event) => { event.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); void choose(slug); }} className={`chip shrink-0 ${tag === slug ? 'border-ink bg-ink text-white' : 'border-ink/15 bg-white hover:border-ink'} ${className}`}>{label}</button>
  );
  return (
    <section aria-label="Design dekhein aur order karein" className="pt-2.5">
      <div role="group" aria-label="Qism" className="no-bar mx-auto flex max-w-store gap-2 overflow-x-auto px-4 pb-2.5 md:flex-wrap md:justify-center md:px-8">
        {chip('all', 'See All')}
        {tags.map((item) => chip(item.slug, item.label))}
      </div>
      <div className={`wrap transition-opacity ${waiting ? 'opacity-50' : ''}`}><Stage card={shown} like={like} onShow={setShown} onPast={past} frame={1.12} /></div>
    </section>
  );
}

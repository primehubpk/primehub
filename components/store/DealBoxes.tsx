'use client';

import Link from 'next/link';
import { useKept } from '@/lib/back';
import { boxesOf } from '@/lib/pick';
import type { BoxKind, Card } from '@/lib/types';
import { CardRow } from './CardRow';
import { useT } from './Lang';

const KINDS: Array<{ kind: BoxKind; label: string; all: (cards: Card[]) => Card[] }> = [
  { kind: 'glass', label: 'Glass', all: (cards) => boxesOf(cards, 'glass') },
  { kind: 'metal', label: 'Metal', all: (cards) => boxesOf(cards, 'metal') },
];

/** Trending deals box: only deal boxes, the glass and the metal ones each behind their own tag. */
export default function DealBoxes({ first, counts }: { first: Record<BoxKind, Card[]>; counts: Record<BoxKind, number> }) {
  const t = useT();
  const [kind, setKind] = useKept<BoxKind>('box-kind', 'glass');
  const now = KINDS.find((item) => item.kind === kind) ?? KINDS[0];
  const href = `/deals?box=${kind}`;
  return (
    <section aria-labelledby="deals" className="wrap mt-8 md:mt-16">
      <div className="flex items-end justify-between gap-4">
        <h2 id="deals" className="heading lined">{t('Trending deals box')}</h2>
        <Link href={href} className="shrink-0 py-2 font-bold text-mor underline underline-offset-4">{t('Sab dekhein')}</Link>
      </div>
      <div role="group" aria-label={t('Deal box ki qism')} className="mt-4 flex gap-2">
        {KINDS.map((item) => <button key={item.kind} type="button" aria-pressed={item.kind === kind} onClick={() => setKind(item.kind)} className={`min-h-[44px] rounded-full border px-6 font-bold ${item.kind === kind ? 'border-night bg-night text-genda' : 'border-ink/20 bg-white'}`}>{t(item.label)} <span className="text-[.84rem] font-semibold tabular-nums opacity-80">{counts[item.kind]}</span></button>)}
      </div>
      <CardRow key={kind} name={`box-${kind}`} all={now.all} cards={first[kind]}>
        <Link href={href} className="grid min-h-[56px] place-items-center rounded-2xl px-4 text-center font-bold text-mor underline underline-offset-4">{t(now.kind === 'glass' ? 'Sab Glass box dekhein' : 'Sab Metal box dekhein')}</Link>
      </CardRow>
    </section>
  );
}

'use client';

import { useEffect } from 'react';
import { useKept } from '@/lib/back';
import { things } from '@/lib/text';
import type { BoxKind, Card } from '@/lib/types';
import Endless from './Endless';
import { Wall } from './ProductCard';
import { useT } from './Lang';

/** All deal boxes, glass and metal each behind their own tag. The address can say which one opens. */
export default function BoxPage({ glass, metal }: { glass: Card[]; metal: Card[] }) {
  const t = useT();
  const [kind, setKind] = useKept<BoxKind>('box-kind', 'glass');
  useEffect(() => { if (new URLSearchParams(window.location.search).get('box') === 'metal') setKind('metal'); }, [setKind]);
  const choose = (next: BoxKind) => { setKind(next); window.history.replaceState(window.history.state, '', `/deals?box=${next}`); };
  const boxes = kind === 'metal' ? metal : glass;
  return (
    <>
      <h1 className="wrap heading mt-4 md:mt-8">{t('Trending deals box')}</h1>
      <div className="wrap mt-4 flex items-center gap-2">
        {(['glass', 'metal'] as const).map((item) => <button key={item} type="button" aria-pressed={item === kind} onClick={() => choose(item)} className={`min-h-[44px] rounded-full border px-6 font-bold ${item === kind ? 'border-night bg-night text-genda' : 'border-ink/20 bg-white'}`}>{t(item === 'glass' ? 'Glass' : 'Metal')}</button>)}
        <p aria-live="polite" className="ms-auto text-sm text-muted">{t(things(boxes.length))}</p>
      </div>
      <div className="wrap mt-5"><h2 className="sr-only">{t('Deal box')}</h2><Wall cards={boxes} eagerCount={4} /></div>
      <Endless without={[...glass, ...metal].map((card) => card.id)} />
    </>
  );
}

'use client';

import type { Card } from '@/lib/types';
import { useT } from './Lang';

/** What a deal box holds, in lines short enough to read at a glance. */
export default function BoxInside({ box, dark = false, className = '' }: { box: NonNullable<Card['box']>; dark?: boolean; className?: string }) {
  const t = useT();
  const [first, ...rest] = box.inside;
  return (
    <div className={`rounded-xl px-3.5 py-2.5 ${dark ? 'bg-white/10' : 'bg-blush'} ${className}`}>
      <h3 className={`text-[.8rem] font-bold ${dark ? 'text-genda' : 'text-mor-dark'}`}>{t('Box mein kya hai')}</h3>
      {first && <p className="mt-0.5 text-[1.05rem] font-bold leading-snug">{t(first)}</p>}
      {rest.map((line) => <p key={line} className="mt-0.5 text-[.92rem] leading-snug">{t(line)}</p>)}
      {!box.half && <p className={`mt-1 text-[.84rem] ${dark ? 'text-white/75' : 'text-muted'}`}>{t('Jaisa photo mein hai, waisa hi milega')}</p>}
    </div>
  );
}

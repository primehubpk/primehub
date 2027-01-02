'use client';

import type { Card } from '@/lib/types';
import { askAbout } from '@/lib/ui';
import { useT } from './Lang';

/** "Sawal poochein" in words, with a question mark before it. */
export default function Ask({ card, className = '' }: { card: Card; className?: string }) {
  const t = useT();
  return (
    <button type="button" onClick={() => askAbout(card)} aria-label={`${t('Sawal poochein')}: ${t.title(card.title)}`} className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${className}`}>
      <span aria-hidden="true" className="grid size-[19px] shrink-0 place-items-center rounded-full border-[1.5px] border-current text-[.72rem] font-extrabold leading-none">?</span>{t('Sawal poochein')}
    </button>
  );
}

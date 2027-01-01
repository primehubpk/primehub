'use client';

import type { Card } from '@/lib/types';
import { useUi } from '@/lib/ui';

/** "Sawal poochein" in words, with a question mark before it. */
export default function Ask({ card, className = '' }: { card: Card; className?: string }) {
  return (
    <button type="button" onClick={() => useUi.setState({ asking: card })} aria-label={`Sawal poochein: ${card.title}`} className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap font-semibold ${className}`}>
      <span aria-hidden="true" className="grid size-[19px] shrink-0 place-items-center rounded-full border-[1.5px] border-current text-[.72rem] font-extrabold leading-none">?</span>Sawal poochein
    </button>
  );
}

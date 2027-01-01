'use client';

import { Heart as Icon } from 'lucide-react';
import { useMine } from '@/lib/mine';

/** Saves a product under Pasand, on this phone. */
export default function Heart({ id, title, className = '' }: { id: string; title: string; className?: string }) {
  const on = useMine((state) => state.liked.includes(id));
  return (
    <button type="button" aria-pressed={on} aria-label={`${title}: pasand`} onClick={() => useMine.getState().like(id)} className={`grid size-11 shrink-0 place-items-center rounded-full ${className}`}>
      <Icon key={String(on)} size={20} aria-hidden="true" className={on ? 'pop fill-gulabi text-gulabi' : ''} />
    </button>
  );
}

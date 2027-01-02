'use client';

import { rupees } from '@/lib/text';
import Abroad from './Abroad';
import { useT } from './Lang';

export default function Price({ price, was, size = 'md', centred = false, unit }: { price: number; was?: number; size?: 'md' | 'lg'; centred?: boolean; /** What this price buys, e.g. "box". */ unit?: string }) {
  const t = useT();
  return (
    <p className={`flex flex-wrap items-baseline gap-x-2 ${centred ? 'mt-1 justify-center' : ''}`}>
      <span className={`font-extrabold tabular-nums ${size === 'lg' ? 'text-[1.75rem] leading-none' : 'text-[1.1rem] leading-tight'}`}>{rupees(price)}{unit && <span className="text-[.85rem] font-semibold text-muted"> / {t(unit)}</span>}</span>
      {was ? (
        <s className={`tabular-nums ${size === 'lg' ? 'text-base' : 'text-sm'} text-muted`}>
          <span className="sr-only">{t('pehle')} </span>{rupees(was)}
        </s>
      ) : null}
      {was && size === 'lg' ? <span className="rounded-full bg-gulabi-wash px-2.5 py-0.5 text-sm font-bold text-gulabi-dark">{t('{0}% kam', Math.round((1 - price / was) * 100))}</span> : null}
      <Abroad rupees={price} />
    </p>
  );
}

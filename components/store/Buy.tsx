'use client';

import { ShoppingBag } from 'lucide-react';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import Ask from './Ask';
import { useT } from './Lang';

/** Question and cart, right under the size and the number, in the page itself. On a narrow screen or with large letters the cart button stands above the question. */
export default function Buy({ card, price, onAdd, dark = false, className = '' }: { card: Card; /** What the chosen number comes to; left out where the price stands right above. */ price?: number; onAdd: () => void; /** On the black card. */ dark?: boolean; className?: string }) {
  const t = useT();
  return (
    <div className={`flex flex-wrap-reverse gap-2 ${className}`}>
      <Ask card={card} className={`min-h-[52px] flex-1 rounded-full border px-3.5 text-[.9rem] ${dark ? 'border-white/35' : 'border-ink/20 bg-white'}`} />
      {card.stock < 1
        ? <p className={`grid min-h-[52px] flex-[1.5] place-items-center whitespace-nowrap rounded-full px-3 font-bold ${dark ? 'text-white/80' : 'bg-line/70 text-muted'}`}>{t('Khatam ho gayi')}</p>
        : (
          <button type="button" onClick={onAdd} className={`btn !min-h-[52px] flex-[1.5] whitespace-nowrap !gap-1.5 !px-3 text-[1rem] ${dark ? 'bg-genda text-ink' : 'btn-dark'}`}>
            <ShoppingBag size={19} aria-hidden="true" className={dark ? '' : 'text-genda'} /> {t('Add to Cart')}
            {price !== undefined && <span className="font-semibold tabular-nums text-genda">{rupees(price)}</span>}
          </button>
        )}
    </div>
  );
}

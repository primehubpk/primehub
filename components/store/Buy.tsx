'use client';

import { ShoppingBag } from 'lucide-react';
import { useCountry } from '@/lib/country';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import Ask from './Ask';
import { useT } from './Lang';
import { useStoreInfo } from './StoreContext';

/** Cart, what delivery costs, and a question: right under the size and the number, in the page itself. */
export default function Buy({ card, price, onAdd, dark = false, className = '' }: { card: Card; /** What the chosen number comes to; left out where the price stands right above. */ price?: number; onAdd: () => void; /** On the black card. */ dark?: boolean; className?: string }) {
  const t = useT();
  const gone = card.stock < 1;
  return (
    <div className={className}>
      {gone
        ? <p className={`grid min-h-[52px] place-items-center rounded-full px-3 font-bold ${dark ? 'bg-white/10 text-white/80' : 'bg-line/70 text-muted'}`}>{t('Khatam ho gayi')}</p>
        : (
          <button type="button" onClick={onAdd} className={`btn !min-h-[52px] w-full whitespace-nowrap !px-3 ${dark ? 'bg-genda text-ink' : 'btn-dark'}`}>
            <ShoppingBag size={19} aria-hidden="true" className={dark ? '' : 'text-genda'} /> {t('Add to Cart')}
            {price !== undefined && <span className="font-semibold tabular-nums text-genda">{rupees(price)}</span>}
          </button>
        )}
      {!gone && <DeliveryLine className={dark ? 'text-white/80' : 'text-ink/75'} />}
      <Ask card={card} className={`mt-2.5 min-h-[48px] w-full rounded-full border px-3.5 text-[.95rem] ${dark ? 'border-white/35' : 'border-ink/20 bg-white'}`} />
    </div>
  );
}

/** What delivery costs, from the same rule the cart counts with. */
function DeliveryLine({ className }: { className: string }) {
  const t = useT();
  const { charge, freeFrom } = useStoreInfo().delivery;
  const abroad = useCountry((state) => state.code) !== 'PK';
  const words = abroad ? t('Bahar ki delivery ka kharcha WhatsApp par batayenge.')
    : charge < 1 ? t('Delivery free')
      : freeFrom > 0 ? t('Delivery {0}, {1} cheezon par free', rupees(charge), freeFrom) : t('Delivery {0}', rupees(charge));
  return <p className={`mt-2 text-center text-[.9rem] font-semibold leading-snug ${className}`}>{words}</p>;
}

'use client';

import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { firstOption } from '@/lib/options';
import type { Card, Option } from '@/lib/types';
import { addToCart, useUi } from '@/lib/ui';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import Price from './Price';
import { productPath } from './ProductCard';
import Sheet from './Sheet';

/** Mounted once for the whole store; any card can open it. */
export default function AddSheet() {
  const card = useUi((state) => state.picking);
  return card ? <Picker key={card.id} card={card} /> : null;
}

function Picker({ card }: { card: Card }) {
  const close = () => useUi.getState().pick(null);
  const [option, setOption] = useState<Option | null>(() => firstOption(card.options));
  const [missing, setMissing] = useState(false);
  return (
    <Sheet
      title={card.options.some((item) => item.short !== card.options[0].short) ? 'Size chunein' : 'Design chunein'}
      onClose={close}
      footer={(
        <button type="button" className="btn-rani w-full" onClick={() => (option ? addToCart(card, option) : setMissing(true))}>
          <ShoppingBag size={20} aria-hidden="true" /> Add to Cart
        </button>
      )}
    >
      <div className="flex gap-4">
        <Photo src={option?.photo || card.photo} alt={card.title} ratio={option?.photo && option.photo !== card.photo ? 1 : card.ratio} eager className="!w-[42%] shrink-0 self-start rounded-lg" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[.95rem] leading-snug">{card.title}</h3>
          <div className="mt-2"><Price price={option?.price ?? card.price} was={card.was} size="lg" /></div>
          <Link href={productPath(card.id)} onClick={close} className="mt-2 inline-block py-1 text-sm font-semibold text-rani underline underline-offset-4">Poori tafseel</Link>
        </div>
      </div>
      <div className="mt-5">
        <OptionPicker options={card.options} value={option} missing={missing} onChange={(next) => { setOption(next); setMissing(false); }} />
      </div>
    </Sheet>
  );
}

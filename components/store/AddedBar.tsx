'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import { useEffect } from 'react';
import { pieces, useCart } from '@/lib/cart';
import { deliveryFor } from '@/lib/delivery';
import { useUi } from '@/lib/ui';
import Photo from './Photo';
import { useStoreInfo } from './StoreContext';
import { useT } from './Lang';

/** One slim line under the header says what went into the cart. It never lies over prices or buttons, and leaves by itself. */
export default function AddedBar() {
  const t = useT();
  const added = useUi((state) => state.added);
  const hide = useUi((state) => state.hideAdded);
  const count = pieces(useCart((state) => state.lines));
  const { delivery } = useStoreInfo();

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(hide, 4000);
    return () => clearTimeout(timer);
  }, [added, hide]);

  if (!added) return <div role="status" className="sr-only" />;
  const { free, left } = deliveryFor(count, delivery);
  return (
    <div role="status" className="fixed inset-x-0 top-[60px] z-40 md:inset-x-auto md:end-8 md:top-[80px]">
      <div key={added.at} className="drop flex items-center gap-2.5 bg-mor px-4 py-2 text-white shadow-lg md:rounded-xl">
        <Photo src={added.option?.photo || added.card.photo} alt="" ratio={1} eager className="!w-10 shrink-0 rounded-md !bg-white/15" />
        <p className="min-w-0 flex-1 text-[.95rem] leading-tight">
          <strong className="flex items-center gap-1"><Check size={17} aria-hidden="true" />{t('Cart mein aa gayi')}</strong>
          <span className="block truncate text-sm text-white/85">{delivery.freeFrom < 1 ? t(added.note) : free ? t('Delivery free ho gayi') : t('{0} aur lein, delivery free', left)}</span>
        </p>
        <Link href="/cart" onClick={hide} className="btn min-h-[44px] shrink-0 bg-white px-4 text-[.95rem] text-mor">{t('Cart kholein')}</Link>
      </div>
    </div>
  );
}

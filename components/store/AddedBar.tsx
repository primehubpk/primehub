'use client';

import Link from 'next/link';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import { pieces, useCart } from '@/lib/cart';
import { useUi } from '@/lib/ui';
import BangleMeter from './BangleMeter';
import Photo from './Photo';
import { useStoreInfo } from './StoreContext';

/** Says what just went into the cart and how far free delivery is. Leaves by itself. */
export default function AddedBar() {
  const added = useUi((state) => state.added);
  const hide = useUi((state) => state.hideAdded);
  const lines = useCart((state) => state.lines);
  const { delivery } = useStoreInfo();

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(hide, 6000);
    return () => clearTimeout(timer);
  }, [added, hide]);

  if (!added) return null;
  return (
    <div role="status" className="on-plum fixed inset-x-3 bottom-[calc(var(--nav-h)+var(--safe-b)+12px)] z-40 mx-auto max-w-md rounded-2xl bg-plum p-3 text-white shadow-[0_12px_40px_-8px_rgba(43,15,46,.6)] md:bottom-6 md:left-auto md:right-6 md:mx-0 md:w-[400px]">
      <div key={added.at} className="sheet flex items-center gap-2.5">
        <Photo src={added.option?.photo || added.card.photo} alt="" ratio={1} eager className="!w-12 shrink-0 rounded-lg !bg-white/10" />
        <p className="min-w-0 flex-1 leading-tight">
          <strong className="block whitespace-nowrap">Cart mein aa gayi</strong>
          <span className="block truncate text-sm text-white/75">{[added.note, added.card.title].filter(Boolean).join(', ')}</span>
        </p>
        <Link href="/cart" onClick={hide} className="btn min-h-[44px] shrink-0 bg-white px-4 text-[.95rem] text-plum">Cart</Link>
        <button type="button" onClick={hide} aria-label="Band karein" className="-ml-2 -mr-2 grid size-9 shrink-0 place-items-center rounded-full text-white/70 hover:text-white"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="mt-3 border-t border-white/15 pt-2.5"><BangleMeter pieces={pieces(lines)} rule={delivery} dark compact /></div>
    </div>
  );
}

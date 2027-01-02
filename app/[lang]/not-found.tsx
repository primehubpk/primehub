'use client';

import Link from 'next/link';
import { useT } from '@/components/store/Lang';

/** A design or a kind that is gone, inside the shop with its search and menu. */
export default function NotFound() {
  const t = useT();
  return (
    <div className="wrap grid min-h-[60vh] place-items-center text-center">
      <div>
        <h1 className="heading">{t('Ye cheez ab yahan nahi')}</h1>
        <p className="mt-2 text-muted">{t('Shayad khatam ho gayi ya link purana hai.')}</p>
        <Link href="/shop" className="btn-main mt-6">{t('Baqi choorian dekhein')}</Link>
      </div>
    </div>
  );
}

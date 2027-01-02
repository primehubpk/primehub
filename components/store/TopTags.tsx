'use client';

import Link from 'next/link';
import { Camera, ChevronDown, Globe, Star } from 'lucide-react';
import { COUNTRIES, countryOf, useCountry } from '@/lib/country';
import { useUi } from '@/lib/ui';
import { useT } from './Lang';

const tag = 'inline-flex h-10 items-center justify-center gap-1 whitespace-nowrap rounded-full border border-ink/15 bg-white px-2.5 text-[.8rem] min-[390px]:gap-1.5 min-[390px]:px-3 min-[390px]:text-[.86rem] font-semibold md:px-4 md:text-[.9rem]';

/** Country, photo search and reviews: always all three in view, also on a narrow phone. */
export default function TopTags({ rating }: { rating: { average: number; count: number } }) {
  const t = useT();
  const code = useCountry((state) => state.code);
  return (
    <div className="mx-auto flex max-w-store gap-1.5 px-2 pt-2.5 md:justify-center md:px-8">
      <label className={`${tag} relative min-w-0 flex-auto md:flex-none`}>
        <Globe size={16} className="shrink-0 text-mor" aria-hidden="true" />
        <span className="sr-only">{t('Aap ka mulk')}</span>
        <span aria-hidden="true" className="truncate">{t(countryOf(code).name)}</span>
        <ChevronDown size={15} className="shrink-0" aria-hidden="true" />
        <select value={code} onChange={(event) => useCountry.getState().choose(event.target.value as typeof code)} className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0">
          {COUNTRIES.map((item) => <option key={item.code} value={item.code}>{t(item.name)}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => useUi.getState().setPhotoSearch(true)} className={`${tag} flex-auto !border-genda !bg-[#FFF3DD] md:flex-none`}>
        <Camera size={18} className="shrink-0" aria-hidden="true" /> {t('Photo search')}
      </button>
      <Link href="/reviews" className={`${tag} flex-auto md:flex-none`}>
        <Star size={16} className="shrink-0 text-genda" fill="currentColor" aria-hidden="true" />
        {rating.count ? <><strong className="tabular-nums">{rating.average.toFixed(1)}</strong> ({rating.count})</> : t('Reviews')}
      </Link>
    </div>
  );
}

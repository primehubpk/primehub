'use client';

import Link from 'next/link';
import { Camera, ChevronDown, Globe, Search, Star } from 'lucide-react';
import { COUNTRIES, countryOf, useCountry } from '@/lib/country';
import { useUi } from '@/lib/ui';

const tag = 'inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-ink/15 bg-white px-2.5 text-[.77rem] md:gap-1.5 md:px-4 md:text-[.9rem] font-semibold';

/** Country, reviews and photo search, then the search line. */
export default function TopTags({ rating }: { rating: { average: number; count: number } }) {
  const code = useCountry((state) => state.code);
  return (
    <div className="wrap pt-3">
      <div className="no-bar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:justify-center md:px-0">
        <label className={`${tag} relative`}>
          <Globe size={16} className="text-mor" aria-hidden="true" />
          <span className="sr-only">Aap ka mulk</span>
          <span aria-hidden="true">{countryOf(code).name}</span>
          <ChevronDown size={15} aria-hidden="true" />
          <select value={code} onChange={(event) => useCountry.getState().choose(event.target.value as typeof code)} className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0">
            {COUNTRIES.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
        <Link href="/reviews" className={tag}>
          <Star size={16} className="text-genda" fill="currentColor" aria-hidden="true" />
          {rating.count ? <><strong className="tabular-nums">{rating.average.toFixed(1)}</strong> {rating.count} reviews</> : 'Rating & reviews'}
        </Link>
        <button type="button" onClick={() => useUi.getState().setPhotoSearch(true)} className={`${tag} !border-gulabi/25 !bg-gulabi-wash text-gulabi-dark`}>
          <Camera size={16} aria-hidden="true" /> Photo search
        </button>
      </div>
      <Link href="/shop?search=1" className="mx-auto mt-2.5 flex h-12 items-center gap-3 rounded-full border border-ink/15 bg-white px-5 text-muted hover:border-ink md:max-w-xl">
        <Search size={19} className="text-ink" aria-hidden="true" /> Kya dhoond rahe hain?
      </Link>
    </div>
  );
}

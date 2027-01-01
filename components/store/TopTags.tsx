'use client';

import Link from 'next/link';
import { Camera, ChevronDown, Globe, Heart, Star } from 'lucide-react';
import { COUNTRIES, countryOf, useCountry } from '@/lib/country';
import { useUi } from '@/lib/ui';

const tag = 'inline-flex h-10 shrink-0 items-center gap-1 rounded-full border border-ink/15 bg-white px-2.5 text-[.77rem] md:gap-1.5 md:px-4 md:text-[.9rem] font-semibold';

/** Country, reviews, photo search and what she liked. */
export default function TopTags({ rating }: { rating: { average: number; count: number } }) {
  const code = useCountry((state) => state.code);
  return (
    <div className="no-bar mx-auto flex max-w-store gap-1.5 overflow-x-auto px-4 pt-2.5 md:justify-center md:px-8">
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
      <Link href="/pasand" className={tag}><Heart size={16} className="text-gulabi" aria-hidden="true" /> Pasand</Link>
    </div>
  );
}

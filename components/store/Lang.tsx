'use client';

import { createContext, useContext, useEffect, useMemo } from 'react';
import { type Book, type Lang, LANG_COOKIE, type Own, type T, translator } from '@/lib/lang';

const Language = createContext<T>(translator('ro', { words: {}, names: {} }));

/** What turns a Roman Urdu line into the language this customer chose. */
export const useT = () => useContext(Language);

const Written = createContext<Own>({});
/** The lines the owner has written over, for his Edit button. */
export const useOwn = () => useContext(Written);

export function LangProvider({ lang, book, own, children }: { lang: Lang; book: Book; own: Own; children: React.ReactNode }) {
  const t = useMemo(() => translator(lang, book, own), [lang, book, own]);
  useEffect(() => { document.documentElement.lang = { ro: 'ur-Latn-PK', en: 'en', ur: 'ur' }[lang]; }, [lang]);
  return <Written.Provider value={own}><Language.Provider value={t}><div dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`lang-${lang}`}>{children}</div></Language.Provider></Written.Provider>;
}

/** Kept for a year. The same page then comes again in the new language; the cart is not touched. */
function choose(lang: Lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
  window.location.reload();
}

const NAMES: Array<{ lang: Lang; label: string; full: string }> = [
  { lang: 'ro', label: 'Roman', full: 'Roman Urdu' },
  { lang: 'en', label: 'Eng', full: 'Eng, English' },
  { lang: 'ur', label: 'اردو', full: 'اردو' },
];

/** All three in view, at the top of every page: one tap and the whole site speaks that language. */
export function LangSwitch() {
  const t = useT();
  return (
    <div role="group" aria-label={t('Zuban')} dir="ltr" className="flex h-8 shrink-0 items-center rounded-full bg-white/15 p-[3px]">
      {NAMES.map((item) => (
        <button key={item.lang} type="button" lang={item.lang === 'ro' ? 'ur-Latn' : item.lang} aria-label={item.full} aria-pressed={item.lang === t.lang} onClick={() => { if (item.lang !== t.lang) choose(item.lang); }} className={`relative h-full rounded-full px-2 text-[.72rem] font-bold leading-none before:absolute before:inset-x-0 before:-inset-y-2 ${item.lang === 'ur' ? 'urdu-label text-[.86rem]' : ''} ${item.lang === t.lang ? 'bg-genda text-ink' : 'text-white'}`}>{item.label}</button>
      ))}
    </div>
  );
}

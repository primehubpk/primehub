'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import Logo from '@/components/store/Logo';

const WORDS = {
  ro: ['Ye cheez ab yahan nahi', 'Shayad khatam ho gayi ya link purana hai.', 'Baqi choorian dekhein'],
  en: ['This page is not here any more', 'It may be sold out, or the link is old.', 'See all bangles'],
  ur: ['یہ چیز اب یہاں نہیں', 'شاید ختم ہو گئی یا لنک پرانا ہے۔', 'باقی چوڑیاں دیکھیں'],
};
const chosen = () => (/(?:^|; )lang=(en|ur)/.exec(document.cookie)?.[1] ?? 'ro') as keyof typeof WORDS;

/** An address the shop never had. It is made once for everybody, so the language is read in the browser. */
export default function NotFound() {
  const lang = useSyncExternalStore(() => () => undefined, chosen, () => 'ro' as const);
  const [title, text, button] = WORDS[lang];
  return (
    <main dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`lang-${lang} on-night grid min-h-dvh place-items-center bg-night px-6 text-center text-white`}>
      <div>
        <Logo />
        <h1 className="heading mt-8">{title}</h1>
        <p className="mt-2 text-white/75">{text}</p>
        <Link href="/shop" className="btn-main mt-6">{button}</Link>
      </div>
    </main>
  );
}

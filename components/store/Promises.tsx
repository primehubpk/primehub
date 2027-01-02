'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useT } from './Lang';

/** Near the end of the home page: where the order is, and the three things every buyer asks about. */
export default function Promises({ address }: { address: string }) {
  const t = useT();
  const lahore = /lahore/i.test(address);
  const cards = [
    { href: '/return-policy', art: <Swap />, look: 'bg-gulabi-wash text-gulabi-dark', title: 'Toot jaye?', text: 'Badal kar dein ya paise wapas' },
    { href: '/terms', art: <Cash />, look: 'bg-mor-wash text-mor-dark', title: 'Cash on delivery', text: 'Parcel milne par paise dein' },
    { href: '/contact', art: <Shop />, look: 'bg-[#FBEFD9] text-[#7A4B06]', title: lahore ? 'Lahore mein dukaan' : 'Hum se milein', text: lahore ? 'Pata aur naqsha dekhein' : 'WhatsApp ya call karein' },
  ];
  return (
    <section aria-label={t('Order aur bharosa')} className="wrap mt-9 md:mt-16">
      <Link href="/track" className="group relative flex min-h-[150px] items-center justify-between overflow-hidden rounded-[26px] bg-night px-5 py-6 text-white md:min-h-[220px] md:px-12">
        <span className="relative z-10 max-w-[58%]">
          <span className="block font-display text-[1.9rem] leading-none md:text-5xl">{t('Mera order kahan hai?')}</span>
          <span className="mt-2 block text-sm leading-snug text-white/80 md:text-lg">{t('Apna mobile number likhein, sab pata chal jayega.')}</span>
          <span className="mt-3 inline-flex items-center gap-1.5 font-bold text-genda">{t('Dekhein')} <ArrowRight size={17} aria-hidden="true" className="transition-transform group-hover:translate-x-1 rtl:rotate-180" /></span>
        </span>
        <Parcel />
      </Link>
      <ul className="mt-3 grid grid-cols-3 gap-2.5 md:mt-5 md:gap-5">
        {cards.map((card) => (
          <li key={card.href}>
            <Link href={card.href} className={`flex h-full flex-col rounded-[22px] px-3 pb-4 pt-4 md:items-center md:px-6 md:pb-8 md:pt-8 md:text-center ${card.look}`}>
              {card.art}
              <span className="mt-3 font-display text-[1.28rem] leading-[1.02] md:text-3xl">{t(card.title)}</span>
              <span className="mt-1.5 text-[.8rem] font-medium leading-snug text-ink/80 md:text-base">{t(card.text)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const art = 'h-auto w-full max-w-[120px] md:max-w-[150px]';

/** A bangle with a gap, and a whole one in its place. */
function Swap() {
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" className={art} fill="none" strokeLinecap="round">
      <circle cx="40" cy="40" r="24" stroke="#CF3458" strokeWidth="8" strokeDasharray="112 39" strokeDashoffset="-14" opacity=".45" />
      <circle cx="80" cy="52" r="25" fill="#fff" stroke="#CF3458" strokeWidth="8" />
      <circle cx="80" cy="52" r="25" stroke="#F2B14C" strokeWidth="2.5" strokeDasharray="1 7" />
      <path d="M71 52l6.500 7L90 45" stroke="#A82443" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

function Cash() {
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" className={art}>
      <rect x="30" y="14" width="76" height="42" rx="7" fill="#8CC9BB" transform="rotate(7 68 35)" />
      <rect x="18" y="22" width="78" height="44" rx="7" fill="#0B6B66" />
      <rect x="23" y="27" width="68" height="34" rx="4" fill="none" stroke="#BFE3DC" strokeWidth="1.5" strokeDasharray="3 3" />
      <circle cx="57" cy="44" r="12" fill="#F2B14C" />
      <text x="57" y="48.500" textAnchor="middle" fontSize="12" fontWeight="800" fill="#12302E">Rs</text>
      <path d="M14 82c12-9 24-10 36-4l22 2c6 0 7-7 1-8l-14-3" fill="none" stroke="#084F4B" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Shop() {
  return (
    <svg viewBox="0 0 120 90" aria-hidden="true" className={art}>
      <rect x="22" y="36" width="76" height="46" rx="4" fill="#fff" />
      <path d="M18 18h84l7 20H11z" fill="#CF3458" />
      <path d="M32 18h14l-2 20H28zM60 18h14l5 20H62zM88 18h14l7 20H95z" fill="#FDECEC" />
      <path d="M11 38a8.200 8.200 0 0 0 16.400 0 8.200 8.200 0 0 0 16.300 0 8.200 8.200 0 0 0 16.300 0 8.200 8.200 0 0 0 16.300 0 8.200 8.200 0 0 0 16.300 0 8.200 8.200 0 0 0 16.400 0z" fill="#A82443" />
      <rect x="72" y="54" width="18" height="28" rx="2" fill="#7A4B06" />
      <rect x="29" y="54" width="36" height="19" rx="2" fill="#F8E3BC" />
      <circle cx="39" cy="64" r="5" fill="none" stroke="#CF3458" strokeWidth="2.5" /><circle cx="54" cy="64" r="5" fill="none" stroke="#0B6B66" strokeWidth="2.5" />
    </svg>
  );
}

function Parcel() {
  return (
    <svg viewBox="0 0 180 130" aria-hidden="true" className="absolute -end-3 bottom-0 h-[92%] max-h-[196px] rtl:-scale-x-100 md:end-10">
      <path d="M70 96c14-8 10-44 26-56 10-8 20-8 32-9" fill="none" stroke="#F2B14C" strokeWidth="2.500" strokeDasharray="2 8" strokeLinecap="round" />
      <path d="M134 8c-10 0-17 7-17 17 0 12 17 27 17 27s17-15 17-27c0-10-7-17-17-17z" fill="#CF3458" /><circle cx="134" cy="25" r="6.500" fill="#fff" />
      <path d="M86 84l38-15 38 15-38 16z" fill="#F4CF97" /><path d="M86 84v30l38 16v-30z" fill="#D9A45B" /><path d="M162 84v30l-38 16v-30z" fill="#C28A42" />
      <path d="M105 76.500l38 15.500v11l-9 4V96l-38-15.500z" fill="#CF3458" opacity=".9" />
    </svg>
  );
}

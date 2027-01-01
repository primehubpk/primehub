'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Camera, Heart, Search } from 'lucide-react';
import { pieces, useCart } from '@/lib/cart';
import { things } from '@/lib/text';
import { useUi } from '@/lib/ui';
import Logo from './Logo';
import { useStoreInfo } from './StoreContext';

const LINKS = [
  { href: '/shop', label: 'Sab cheezein' },
  { href: '/deals', label: 'Mega Deals' },
  { href: '/dekhein', label: 'Watch & Order' },
  { href: '/skills', label: 'Prime Skills' },
  { href: '/track', label: 'Order track' },
];
const icon = 'grid size-11 place-items-center rounded-full hover:bg-blush';

export default function Header({ announcement }: { announcement: string }) {
  const path = usePathname();
  const count = pieces(useCart((state) => state.lines));
  const { freeFrom } = useStoreInfo().delivery;
  return (
    <>
      <p role="region" aria-label="Khabar" className="ticker grid h-8 place-items-center overflow-hidden bg-ink px-3 text-center text-[.8rem] font-semibold text-white">
        <span>Worldwide delivery available</span>
        {freeFrom > 0 && <span>Pakistan mein {freeFrom} cheezon par delivery free</span>}
      </p>
      {announcement && <p className="bg-gulabi-wash px-4 py-1.5 text-center text-sm font-semibold text-gulabi-dark">{announcement}</p>}
      <header className="sticky top-0 z-30 border-b border-line bg-page/95 text-ink backdrop-blur">
        <div className="wrap flex h-14 items-center gap-0.5 md:h-[72px] md:gap-2 lg:gap-5">
          <Link href="/" aria-label="PrimeHubMall home" className="mr-auto md:mr-0"><Logo /></Link>
          <nav aria-label="Main" className="mr-auto hidden items-center gap-1 md:flex [&>a:nth-child(n+4)]:hidden lg:[&>a:nth-child(n+4)]:inline">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="whitespace-nowrap rounded-full px-2 py-2 text-[.95rem] lg:px-3 font-semibold text-ink/75 hover:text-ink aria-[current]:bg-blush aria-[current]:text-ink">{link.label}</Link>
            ))}
          </nav>
          <Link href="/shop?search=1" aria-label="Search karein" className={icon}><Search size={21} aria-hidden="true" /></Link>
          <button type="button" onClick={() => useUi.getState().setPhotoSearch(true)} aria-label="Photo se dhoondein" className={`${icon} !hidden md:!grid`}><Camera size={21} aria-hidden="true" /></button>
          <Link href="/pasand" aria-label="Pasand" className={icon}><Heart size={21} aria-hidden="true" /></Link>
          <Link href="/cart" aria-label={`Cart ${String(count).padStart(2, '0')}, ${things(count)}`} className="ml-1 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[.9rem] font-semibold text-white hover:bg-night">
            Cart <span key={count} className={`tabular-nums ${count ? 'pop text-genda' : 'text-white/60'}`}>{String(count).padStart(2, '0')}</span>
          </Link>
        </div>
      </header>
    </>
  );
}

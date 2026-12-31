'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Camera, Heart, Search, ShoppingBag } from 'lucide-react';
import { pieces, useCart } from '@/lib/cart';
import { useUi } from '@/lib/ui';
import Logo from './Logo';
import { things } from '@/lib/text';

const LINKS = [
  { href: '/shop', label: 'Sab cheezein' },
  { href: '/deals', label: 'Mega Deals' },
  { href: '/dekhein', label: 'Dekhein' },
  { href: '/skills', label: 'Prime Skills' },
  { href: '/track', label: 'Order track' },
];

export default function Header({ announcement }: { announcement: string }) {
  const path = usePathname();
  const count = pieces(useCart((state) => state.lines));
  return (
    <>
      {announcement && <p className="bg-rani px-4 py-1.5 text-center text-sm font-semibold text-white">{announcement}</p>}
      <header className="on-plum sticky top-0 z-30 bg-plum text-white">
        <div className="wrap flex h-14 items-center gap-1 md:h-[72px] md:gap-6">
          <Link href="/" aria-label="PrimeHubMall home" className="mr-auto py-2 md:mr-0"><Logo /></Link>
          <nav aria-label="Main" className="mr-auto hidden items-center gap-1 md:flex">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="rounded-lg px-3 py-2 text-[.95rem] font-semibold text-white/85 hover:bg-white/10 hover:text-white aria-[current]:text-white aria-[current]:underline aria-[current]:decoration-gold aria-[current]:decoration-2 aria-[current]:underline-offset-8">{link.label}</Link>
            ))}
          </nav>
          <Link href="/shop?search=1" aria-label="Search karein" className="grid size-11 place-items-center rounded-full hover:bg-white/10"><Search size={22} aria-hidden="true" /></Link>
          <button type="button" onClick={() => useUi.getState().setPhotoSearch(true)} aria-label="Photo se dhoondein" className="hidden size-11 place-items-center rounded-full hover:bg-white/10 md:grid"><Camera size={22} aria-hidden="true" /></button>
          <Link href="/pasand" aria-label="Pasand" className="grid size-11 place-items-center rounded-full hover:bg-white/10"><Heart size={22} aria-hidden="true" /></Link>
          <Link href="/cart" aria-label={`Cart, ${things(count)}`} className="relative grid size-11 place-items-center rounded-full hover:bg-white/10">
            <ShoppingBag size={22} aria-hidden="true" />
            {count > 0 && <span key={count} className="pop absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-rani px-1 text-xs font-bold">{count}</span>}
          </Link>
        </div>
      </header>
    </>
  );
}

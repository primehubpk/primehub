'use client';

import Link from 'next/link';
import { usePath } from '@/lib/path';
import { Home, LayoutGrid, ShoppingBag, Truck } from 'lucide-react';
import { pieces, useCart } from '@/lib/cart';
import Mark from './Mark';
import { useT } from './Lang';

const ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/shop', label: 'Shop', icon: LayoutGrid },
  { href: '/dekhein', label: 'PrimeHub', icon: LayoutGrid },
  { href: '/cart', label: 'Cart', icon: ShoppingBag },
  { href: '/track', label: 'Order', icon: Truck },
];

export default function BottomNav() {
  const t = useT();
  const path = usePath();
  const count = pieces(useCart((state) => state.lines));
  // Pages with their own big button at the bottom keep that place for it.
  if (/^\/(product\/|cart)/.test(path)) return null;
  return (
    <nav aria-label={t('Neeche ka menu')} className="fixed inset-x-3 bottom-[calc(var(--safe-b)+10px)] z-30 mx-auto max-w-md rounded-full bg-white text-ink shadow-[0_12px_34px_-8px_rgba(70,30,20,.4)] ring-1 ring-ink/10 md:hidden">
      <ul className="grid h-[var(--nav-h)] grid-cols-[1fr_1fr_1.25fr_1fr_1fr] p-1.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href) || (href === '/shop' && /^\/(category|deals)/.test(path));
          if (href === '/dekhein') {
            return (
              <li key={href} className="relative">
                <Link href={href} aria-current={active ? 'page' : undefined} className="flex h-full flex-col items-center justify-end pb-0.5 text-[.68rem] font-bold leading-none">
                  {/* The big one in the middle: pictures of every design. */}
                  <span aria-hidden="true" className={`absolute -top-[28px] rounded-[23px] bg-white p-1 shadow-[0_10px_22px_-8px_rgba(10,40,38,.7)] ${active ? 'ring-2 ring-genda' : ''}`}><Mark tile="bg-[radial-gradient(120%_120%_at_30%_10%,#1F4F4B,#0B201F)]" className="size-[58px] rounded-[19px] text-[1.9rem]" /></span>
                  {t(label)}
                </Link>
              </li>
            );
          }
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={`flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold ${active ? 'bg-ink text-white' : 'text-ink/70'}`}>
                <span className="relative">
                  <Icon size={23} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  {href === '/cart' && count > 0 && <span key={count} className="pop absolute -end-3 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-gulabi px-1 text-[.7rem] font-bold text-white ring-2 ring-white">{count}</span>}
                </span>
                {t(label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

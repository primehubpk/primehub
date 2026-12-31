'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, Play, ShoppingBag, Truck } from 'lucide-react';
import { pieces, useCart } from '@/lib/cart';

const ITEMS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/shop', label: 'Shop', icon: LayoutGrid },
  { href: '/dekhein', label: 'Dekhein', icon: Play },
  { href: '/cart', label: 'Cart', icon: ShoppingBag },
  { href: '/track', label: 'Order', icon: Truck },
];

export default function BottomNav() {
  const path = usePathname();
  const count = pieces(useCart((state) => state.lines));
  // Pages with their own big button at the bottom keep that place for it.
  if (/^\/(product\/|cart)/.test(path)) return null;
  return (
    <nav aria-label="Neeche ka menu" className="on-plum fixed inset-x-3 bottom-[calc(var(--safe-b)+10px)] z-30 mx-auto max-w-md rounded-[22px] bg-plum text-white shadow-[0_10px_30px_-6px_rgba(43,15,46,.55)] ring-1 ring-white/10 md:hidden">
      <ul className="grid h-[var(--nav-h)] grid-cols-5 p-1.5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href) || (href === '/shop' && /^\/(category|deals)/.test(path));
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold rounded-2xl ${active ? 'bg-white text-plum' : 'text-white/80'}`}>
                <span className="relative">
                  <Icon size={23} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  {href === '/cart' && count > 0 && <span key={count} className="pop absolute -right-3 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rani px-1 text-[.7rem] font-bold text-white ring-2 ring-plum">{count}</span>}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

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
  return (
    <nav aria-label="Neeche ka menu" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[var(--safe-b)] md:hidden">
      <ul className="grid h-[var(--nav-h)] grid-cols-5">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href) || (href === '/shop' && /^\/(category|product|deals)/.test(path));
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? 'page' : undefined} className={`flex h-full flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? 'text-rani' : 'text-ink/70'}`}>
                <span className="relative">
                  <Icon size={23} strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                  {href === '/cart' && count > 0 && <span key={count} className="pop absolute -right-3 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rani px-1 text-[.7rem] font-bold text-white">{count}</span>}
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

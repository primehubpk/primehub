'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft, Heart, ShoppingBag } from 'lucide-react';
import { canGoBack } from '@/lib/back';
import { pieces, useCart } from '@/lib/cart';
import { things } from '@/lib/text';
import Logo from './Logo';
import Mark from './Mark';
import SearchBox from './SearchBox';
import { useStoreInfo } from './StoreContext';

const LINKS = [
  { href: '/shop', label: 'Sab cheezein' },
  { href: '/deals', label: 'Mega Deals' },
  { href: '/dekhein', label: 'PrimeHub photos' },
  { href: '/skills', label: 'Prime Skills' },
  { href: '/track', label: 'Order track' },
];

export default function Header({ announcement, names }: { announcement: string; names: string[] }) {
  const path = usePathname();
  const router = useRouter();
  const count = pieces(useCart((state) => state.lines));
  const { freeFrom } = useStoreInfo().delivery;
  const home = path === '/';
  const back = () => { if (canGoBack()) router.back(); else router.push('/'); };
  return (
    <>
      <p role="region" aria-label="Khabar" className="flex min-h-8 items-center justify-center gap-[1.6vw] bg-ink px-2 py-1 text-center text-[min(.82rem,3.25vw)] font-semibold leading-none text-white">
        {freeFrom > 0 && <><span className="whitespace-nowrap">Pakistan mein {freeFrom} cheezon par free delivery</span><span aria-hidden="true" className="size-1 shrink-0 rounded-full bg-genda" /></>}
        <span className="whitespace-nowrap text-genda">Worldwide delivery</span>
      </p>
      {announcement && <p className="bg-gulabi-wash px-4 py-1.5 text-center text-sm font-semibold text-gulabi-dark">{announcement}</p>}
      <header className="sticky top-0 z-30 border-b border-line bg-page/95 text-ink backdrop-blur">
        <div className="wrap flex h-[60px] items-center gap-2 !px-3 md:h-[72px] md:gap-4 md:!px-8">
          {!home && <button type="button" onClick={back} aria-label="Wapas" className="-ml-1 grid size-10 shrink-0 place-items-center rounded-full border border-ink/15 bg-white hover:border-ink md:hidden"><ChevronLeft size={23} aria-hidden="true" /></button>}
          <Link href="/" aria-label="PrimeHubMall home" className="shrink-0">
            <Logo className={home ? 'max-md:h-10 max-md:px-3 max-md:[&>span]:text-[1.06rem]' : 'max-md:hidden'} />
            {!home && <Mark className="size-10 rounded-[13px] text-[1.2rem] md:hidden" />}
          </Link>
          <nav aria-label="Main" className="hidden items-center lg:flex">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="whitespace-nowrap rounded-full px-2.5 py-2 text-[.92rem] font-semibold text-ink/75 hover:text-ink aria-[current]:bg-blush aria-[current]:text-ink">{link.label}</Link>
            ))}
          </nav>
          <div className="flex min-w-0 flex-1 md:justify-end"><SearchBox names={names} /></div>
          <Link href="/pasand" aria-label="Pasand" className="hidden size-11 shrink-0 place-items-center rounded-full hover:bg-blush md:grid"><Heart size={21} aria-hidden="true" /></Link>
          <Link href="/cart" aria-label={`Cart, ${things(count)}`} className="relative grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white hover:bg-night">
            <ShoppingBag size={20} aria-hidden="true" />
            {count > 0 && <span key={count} className="pop absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gulabi px-1 text-[.7rem] font-bold tabular-nums ring-2 ring-page">{count}</span>}
          </Link>
        </div>
      </header>
    </>
  );
}

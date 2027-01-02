'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { usePath } from '@/lib/path';
import { ChevronLeft, ShoppingBag } from 'lucide-react';
import { canGoBack } from '@/lib/back';
import { pieces, useCart } from '@/lib/cart';
import { things } from '@/lib/text';
import Logo from './Logo';
import Mark from './Mark';
import SearchBox from './SearchBox';
import { useStoreInfo } from './StoreContext';
import { LangSwitch, useT } from './Lang';

const LINKS = [
  { href: '/shop', label: 'Sab cheezein' },
  { href: '/deals', label: 'Deals box' },
  { href: '/dekhein', label: 'PrimeHub photos' },
  { href: '/skills', label: 'Prime Skills' },
  { href: '/track', label: 'Order track' },
];

export default function Header({ announcement, names }: { announcement: string; names: string[] }) {
  const t = useT();
  const path = usePath();
  const router = useRouter();
  const count = pieces(useCart((state) => state.lines));
  const { freeFrom } = useStoreInfo().delivery;
  const home = path === '/';
  const back = () => { if (canGoBack()) router.back(); else router.push('/'); };
  return (
    <>
      <div role="region" aria-label={t('Khabar')} className="flex min-h-[44px] items-center justify-between gap-2 bg-ink px-3 py-1 text-[min(.8rem,3vw)] font-semibold leading-[1.3] text-white md:px-8">
        <p>
          {freeFrom > 0 && <>{t('Pakistan mein {0} cheezon par free delivery', freeFrom)} <span aria-hidden="true" className="mx-0.5 text-genda">•</span> </>}
          <span className="whitespace-nowrap text-genda">{t('Worldwide delivery')}</span>
        </p>
        <LangSwitch />
      </div>
      {announcement && <p className="bg-gulabi-wash px-4 py-1.5 text-center text-sm font-semibold text-gulabi-dark">{t(announcement)}</p>}
      <header className="sticky top-0 z-30 border-b border-line bg-page/95 text-ink backdrop-blur">
        <div className="wrap flex h-[60px] items-center gap-2 !px-3 md:h-[72px] md:gap-4 md:!px-8">
          {!home && <button type="button" onClick={back} aria-label={t('Wapas')} className="-ms-1 grid size-10 shrink-0 place-items-center rounded-full border border-ink/15 bg-white hover:border-ink md:hidden"><ChevronLeft size={23} className="rtl:rotate-180" aria-hidden="true" /></button>}
          <Link href="/" aria-label={t('PH Prime Hub Mall home')} className="shrink-0">
            <Logo className={home ? '' : 'max-md:hidden'} />
            {!home && <Mark className="size-10 rounded-[12px] text-[1.3rem] md:hidden" />}
          </Link>
          <nav aria-label={t('Main')} className="hidden items-center lg:flex">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="whitespace-nowrap rounded-full px-2.5 py-2 text-[.92rem] font-semibold text-ink/75 hover:text-ink aria-[current]:bg-blush aria-[current]:text-ink">{t(link.label)}</Link>
            ))}
          </nav>
          <div className="flex min-w-0 flex-1 md:justify-end"><SearchBox names={names} /></div>
          <Link href="/cart" aria-label={`${t('Cart')}, ${t(things(count))}`} className="relative grid size-11 shrink-0 place-items-center rounded-full bg-ink text-white hover:bg-night">
            <ShoppingBag size={20} aria-hidden="true" />
            {count > 0 && <span key={count} className="pop absolute -end-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gulabi px-1 text-[.7rem] font-bold tabular-nums ring-2 ring-page">{count}</span>}
          </Link>
        </div>
      </header>
    </>
  );
}

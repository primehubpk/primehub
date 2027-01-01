import Link from 'next/link';
import { whatsappLink } from '@/lib/text';
import type { Category, Settings } from '@/lib/types';
import Urdu from '@/components/Urdu';
import Logo from './Logo';

const HELP = [
  { href: '/track', label: 'Order track karein' },
  { href: '/skills', label: 'Prime Skills' },
  { href: '/return-policy', label: 'Wapsi aur toot phoot' },
  { href: '/contact', label: 'Raabta' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy-policy', label: 'Privacy' },
];

export default function Footer({ settings, categories }: { settings: Settings; categories: Category[] }) {
  return (
    <footer className="on-night mt-16 bg-night pb-[calc(var(--nav-h)+var(--safe-b)+2.25rem)] text-white md:pb-10">
      <div className="wrap grid gap-10 pt-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Urdu word="khanak" label="Choorion ki khanak" className="h-16 text-genda" />
          <Logo className="mt-6" />
          {settings.address && <address className="mt-3 max-w-xs whitespace-pre-line text-[.95rem] not-italic leading-relaxed text-white/75">{settings.address}</address>}
          <a href={whatsappLink(settings.whatsapp, 'Assalam o Alaikum, mujhe choorion ke baare mein poochna hai.')} target="_blank" rel="noopener noreferrer" className="btn mt-5 bg-white text-night">WhatsApp par baat karein</a>
        </div>
        <nav aria-label="Categories">
          <h2 className="font-display text-2xl">Kya chahiye</h2>
          <ul className="mt-3 text-[.95rem] text-white/80">
            {categories.slice(0, 8).map((category) => <li key={category.slug}><Link href={`/category/${category.slug}`} className="block py-1.5 hover:text-white hover:underline">{category.title}</Link></li>)}
          </ul>
        </nav>
        <nav aria-label="Madad">
          <h2 className="font-display text-2xl">Madad</h2>
          <ul className="mt-3 text-[.95rem] text-white/80">
            {HELP.map((link) => <li key={link.href}><Link href={link.href} className="block py-1.5 hover:text-white hover:underline">{link.label}</Link></li>)}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

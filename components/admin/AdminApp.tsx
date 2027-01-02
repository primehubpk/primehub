'use client';

import { ClipboardList, LayoutGrid, Package, Settings2, ShoppingCart, Tag } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Logo from '@/components/store/Logo';
import CategoriesTab from './CategoriesTab';
import DealsTab from './DealsTab';
import GapsTab from './GapsTab';
import OrdersTab from './OrdersTab';
import ProductsTab from './ProductsTab';
import SettingsTab from './SettingsTab';
import { markAdmin } from '@/lib/adminNumbers';
import { call, say } from './api';
import { Label, Notice } from './ui';

const TABS = [
  { key: 'orders', label: 'Orders', icon: ShoppingCart, view: OrdersTab },
  { key: 'products', label: 'Products', icon: Package, view: ProductsTab },
  { key: 'baqi', label: 'Baqi', icon: ClipboardList, view: GapsTab },
  { key: 'categories', label: 'Categories', icon: LayoutGrid, view: CategoriesTab },
  { key: 'deals', label: 'Deals', icon: Tag, view: DealsTab },
  { key: 'settings', label: 'Settings', icon: Settings2, view: SettingsTab },
] as const;

export default function AdminApp() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('orders');

  useEffect(() => {
    call<{ signedIn: boolean }>('session').then((data) => {
      // /admin?tab=baqi opens that list straight away, also after the password.
      const asked = TABS.find((item) => item.key === new URLSearchParams(window.location.search).get('tab'));
      if (asked) setTab(asked.key);
      markAdmin(data.signedIn); setSignedIn(data.signedIn);
    }).catch(() => setSignedIn(false));
    const out = () => setSignedIn(false);
    window.addEventListener('admin-signed-out', out);
    return () => window.removeEventListener('admin-signed-out', out);
  }, []);

  if (signedIn === null) return <main className="grid min-h-dvh place-items-center text-muted">Khul raha hai...</main>;
  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />;

  const View = TABS.find((item) => item.key === tab)!.view;
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="on-night bg-night text-white">
        <div className="wrap flex h-14 items-center justify-between"><Logo /><Link href="/" className="rounded-lg px-2 py-2 text-sm font-semibold underline underline-offset-4">Site dekhein</Link></div>
      </header>
      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[var(--safe-b)] md:sticky md:top-0 md:border-b md:border-t-0">
        <ul className="mx-auto grid max-w-store grid-cols-6 md:flex md:gap-2 md:px-8">
          {TABS.map(({ key, label, icon: Icon }) => (
            <li key={key}>
              <button type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => { setTab(key); window.history.replaceState(null, '', `?tab=${key}`); window.scrollTo(0, 0); }} className={`flex w-full flex-col items-center gap-0.5 py-2 text-[.68rem] font-semibold md:flex-row md:gap-2 md:px-4 md:py-4 md:text-base ${tab === key ? 'text-mor' : 'text-ink/70'}`}>
                <Icon size={22} aria-hidden="true" />{label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <main className="wrap max-w-4xl pt-5 md:pt-8"><View /></main>
    </div>
  );
}

function Login({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <main className="grid min-h-dvh place-items-center bg-night p-4">
      <form
        className="w-full max-w-sm space-y-4 rounded-2xl bg-page p-6"
        onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          setError('');
          try { await call('session', 'POST', { password }); markAdmin(true); onDone(); } catch (problem) { setError(say(problem)); } finally { setBusy(false); }
        }}
      >
        <Logo />
        <h1 className="font-display text-2xl">Admin</h1>
        <Label text="Password"><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="field" autoFocus /></Label>
        <Notice text={error} bad />
        <button type="submit" disabled={busy || !password} className="btn-main w-full">{busy ? 'Khul raha hai...' : 'Kholein'}</button>
      </form>
    </main>
  );
}

'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Deal } from '@/app/api/admin/deals/route';
import type { AdminProduct } from '@/app/api/admin/products/route';
import Photo from '@/components/store/Photo';
import Sheet from '@/components/store/Sheet';
import { typedNumber } from '@/lib/adminNumbers';
import { rupees } from '@/lib/text';
import { call, say } from './api';
import { Said } from './ui';

export default function DealsTab() {
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([call<{ enabled: boolean; deals: Deal[] }>('deals'), call<{ products: AdminProduct[] }>('products')])
      .then(([data, list]) => { setDeals(data.deals); setEnabled(data.enabled); setProducts(list.products); })
      .catch((problem) => setError(say(problem)));
  }, []);

  const byId = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const change = (next: Deal[]) => { setDeals(next); setDirty(true); setMessage(''); };
  const save = async () => {
    setBusy(true);
    setError('');
    try { await call('deals', 'PUT', { enabled, deals }); setDirty(false); setMessage('Deals save ho gayin.'); } catch (problem) { setError(say(problem)); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="heading">Mega Deals</h1>
        <button type="button" className="btn-main" onClick={() => setAdding(true)}><Plus size={20} aria-hidden="true" />Deal lagayein</button>
      </div>
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" checked={enabled} onChange={(event) => { setEnabled(event.target.checked); setDirty(true); }} className="size-5 accent-mor" />Deals site par chal rahi hain</label>
      {(deals?.length ?? 0) > 8 && <input type="search" aria-label="Deal dhoondein" placeholder="PH number ya naam" value={query} onChange={(event) => setQuery(event.target.value)} className="field" />}
      <Said text={message} error={error} />
      {!deals && !error && <p className="py-10 text-center text-muted">Deals aa rahi hain...</p>}
      <ul className={`divide-y divide-line rounded-2xl bg-white ring-1 ring-line ${dirty ? 'mb-24' : ''}`}>
        {deals?.map((deal, index) => {
          const product = byId.get(deal.productId);
          if (query && !finds(product, query)) return null;
          return (
            <li key={deal.productId} className="flex items-center gap-3 p-3">
              {product && <Photo src={product.photo} alt="" ratio={1} className="!w-14 shrink-0 rounded-lg" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <p className="line-clamp-2 min-w-0 flex-1 text-[.95rem] leading-tight">{Boolean(product?.no) && <strong className="text-mor-dark">PH-{product!.no} </strong>}{product?.title ?? 'Ye product ab nahi hai'}</p>
                  <button type="button" aria-label="Deal hatayein" onClick={() => change(deals.filter((_, i) => i !== index))} className="grid size-11 shrink-0 place-items-center text-mor-dark"><Trash2 size={19} aria-hidden="true" /></button>
                </div>
                <div className="mt-1 flex gap-2">
                  {(['was', 'price'] as const).map((name) => (
                    <label key={name} className="flex min-w-0 max-w-[9rem] flex-1 items-center gap-1.5 text-sm text-muted">{name === 'was' ? 'Pehle' : 'Ab'}
                      <input type="number" inputMode="numeric" min={0} value={deal[name] || ''} onChange={(event) => change(deals.map((item, i) => (i === index ? { ...item, [name]: Number(event.target.value) } : item)))} className="h-11 w-full min-w-0 rounded-lg border border-ink/20 px-2 text-base font-bold tabular-nums text-ink" />
                    </label>
                  ))}
                </div>
                {deal.was > 0 && deal.was <= deal.price && <p className="mt-1 text-sm font-semibold text-mor-dark">Pehle wali qeemat Ab se zyada likhein, warna kati hui qeemat nahi dikhegi.</p>}
                {product && (product.hidden || product.off || product.wholesale) && <p className="mt-1 text-sm text-muted">Ye site par nahi dikhti.</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {dirty && <div className="fixed inset-x-0 bottom-[calc(58px+var(--safe-b))] z-30 border-t border-line bg-white p-3 md:bottom-0"><button type="button" disabled={busy} onClick={save} className="btn-main mx-auto flex w-full max-w-4xl">{busy ? 'Save ho raha hai...' : 'Deals save karein'}</button></div>}
      {adding && <PickProduct products={products.filter((product) => !product.wholesale && !product.hidden && !product.off && !deals?.some((deal) => deal.productId === product.id))} onClose={() => setAdding(false)} onPick={(product) => { change([{ productId: product.id, price: Math.max(5, Math.round((product.price * 0.85) / 5) * 5), was: product.price }, ...(deals ?? [])]); setAdding(false); }} />}
    </div>
  );
}

/** By its PH number, or by words of its name. */
const finds = (product: AdminProduct | undefined, query: string) => {
  const no = typedNumber(query);
  return Boolean(product) && (no ? product!.no === no : query.toLowerCase().split(/\s+/).every((word) => product!.title.toLowerCase().includes(word)));
};

function PickProduct({ products, onPick, onClose }: { products: AdminProduct[]; onPick: (product: AdminProduct) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const list = products.filter((product) => finds(product, query)).slice(0, 40);
  return (
    <Sheet title="Kis par deal lagani hai?" onClose={onClose}>
      <input type="search" aria-label="Product dhoondein" placeholder="PH number ya naam" value={query} onChange={(event) => setQuery(event.target.value)} className="field" />
      <ul className="mt-3 divide-y divide-line">
        {list.map((product) => (
          <li key={product.id}><button type="button" onClick={() => onPick(product)} className="flex w-full items-center gap-3 py-2 text-left"><Photo src={product.photo} alt="" ratio={1} className="!w-14 shrink-0 rounded-lg" /><span className="min-w-0 flex-1 text-[.95rem] leading-snug">{product.no > 0 && <strong className="text-mor-dark">PH-{product.no} </strong>}{product.title}</span><strong className="tabular-nums">{rupees(product.price)}</strong></button></li>
        ))}
      </ul>
    </Sheet>
  );
}

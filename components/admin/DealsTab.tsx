'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Deal } from '@/app/api/admin/deals/route';
import type { AdminProduct } from '@/app/api/admin/products/route';
import Photo from '@/components/store/Photo';
import Sheet from '@/components/store/Sheet';
import { rupees } from '@/lib/text';
import { call, say } from './api';
import { Notice } from './ui';

export default function DealsTab() {
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [adding, setAdding] = useState(false);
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
        <button type="button" className="btn-rani" onClick={() => setAdding(true)}><Plus size={20} aria-hidden="true" />Deal lagayein</button>
      </div>
      <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" checked={enabled} onChange={(event) => { setEnabled(event.target.checked); setDirty(true); }} className="size-5 accent-rani" />Deals site par chal rahi hain</label>
      <Notice text={message} />
      <Notice text={error} bad />
      {!deals && !error && <p className="py-10 text-center text-muted">Deals aa rahi hain...</p>}
      <ul className={`divide-y divide-line rounded-2xl bg-white ring-1 ring-line ${dirty ? 'mb-24' : ''}`}>
        {deals?.map((deal, index) => {
          const product = byId.get(deal.productId);
          return (
            <li key={deal.productId} className="flex items-center gap-3 p-3">
              {product && <Photo src={product.photo} alt="" ratio={1} className="!w-14 shrink-0 rounded-lg" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <p className="line-clamp-2 min-w-0 flex-1 text-[.95rem] leading-tight">{product?.title ?? 'Ye product ab nahi hai'}</p>
                  <button type="button" aria-label="Deal hatayein" onClick={() => change(deals.filter((_, i) => i !== index))} className="grid size-11 shrink-0 place-items-center text-rani-dark"><Trash2 size={19} aria-hidden="true" /></button>
                </div>
                <div className="mt-1 flex gap-2">
                  {(['was', 'price'] as const).map((name) => (
                    <label key={name} className="flex items-center gap-1.5 text-sm text-muted">{name === 'was' ? 'Pehle' : 'Ab'}
                      <input type="number" inputMode="numeric" min={0} value={deal[name] || ''} onChange={(event) => change(deals.map((item, i) => (i === index ? { ...item, [name]: Number(event.target.value) } : item)))} className="h-11 w-20 rounded-lg border border-ink/20 px-2 text-base font-bold tabular-nums text-ink" />
                    </label>
                  ))}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {dirty && <div className="fixed inset-x-0 bottom-[calc(58px+var(--safe-b))] z-30 border-t border-line bg-white p-3 md:bottom-0"><button type="button" disabled={busy} onClick={save} className="btn-rani mx-auto flex w-full max-w-4xl">{busy ? 'Save ho raha hai...' : 'Deals save karein'}</button></div>}
      {adding && <PickProduct products={products.filter((product) => !product.wholesale && !product.hidden && !deals?.some((deal) => deal.productId === product.id))} onClose={() => setAdding(false)} onPick={(product) => { change([{ productId: product.id, price: Math.max(5, Math.round((product.price * 0.85) / 5) * 5), was: product.price }, ...(deals ?? [])]); setAdding(false); }} />}
    </div>
  );
}

function PickProduct({ products, onPick, onClose }: { products: AdminProduct[]; onPick: (product: AdminProduct) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = products.filter((product) => words.every((word) => product.title.toLowerCase().includes(word))).slice(0, 40);
  return (
    <Sheet title="Kis par deal lagani hai?" onClose={onClose}>
      <input type="search" aria-label="Product dhoondein" placeholder="Naam se dhoondein" value={query} onChange={(event) => setQuery(event.target.value)} className="field" />
      <ul className="mt-3 divide-y divide-line">
        {list.map((product) => (
          <li key={product.id}><button type="button" onClick={() => onPick(product)} className="flex w-full items-center gap-3 py-2 text-left"><Photo src={product.photo} alt="" ratio={1} className="!w-14 shrink-0 rounded-lg" /><span className="min-w-0 flex-1 text-[.95rem] leading-snug">{product.title}</span><strong className="tabular-nums">{rupees(product.price)}</strong></button></li>
        ))}
      </ul>
    </Sheet>
  );
}

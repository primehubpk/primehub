'use client';

import { Eye, EyeOff, FolderInput, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AdminCategory } from '@/app/api/admin/categories/route';
import type { WaitingPost } from '@/app/api/admin/posts/route';
import type { AdminProduct } from '@/app/api/admin/products/route';
import Photo from '@/components/store/Photo';
import Sheet from '@/components/store/Sheet';
import type { ProductForm } from '@/lib/products';
import { rupees, slugify } from '@/lib/text';
import { call, say } from './api';
import ProductEditor from './ProductEditor';
import { Confirm, Notice } from './ui';

const STEP = 40;
const NEW: ProductForm = { title: '', category: '', price: 0, oldPrice: 0, stock: 30, description: '', photos: [], sizes: [], hidden: false };

export default function ProductsTab() {
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [shown, setShown] = useState(STEP);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<ProductForm | null>(null);
  const [asking, setAsking] = useState<'delete' | 'move' | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [list, groups] = await Promise.all([call<{ products: AdminProduct[] }>('products'), call<{ categories: AdminCategory[] }>('categories')]);
      setProducts(list.products);
      setCategories(groups.categories);
    } catch (problem) { setError(say(problem)); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loading from the server
  useEffect(() => { void load(); }, [load]);

  const list = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return (products ?? []).filter((product) =>
      (category === 'chupi' ? product.hidden : category === 'wholesale' ? product.wholesale : !product.wholesale && (!category || slugify(product.category) === category))
      && words.every((word) => product.title.toLowerCase().includes(word)));
  }, [products, query, category]);

  const toggle = (id: string) => setPicked((before) => {
    const next = new Set(before);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true); setError(''); setMessage('');
    try {
      await work();
      setMessage(done);
      setPicked(new Set());
      setAsking(null);
      await load();
    } catch (problem) { setError(say(problem)); setAsking(null); } finally { setBusy(false); }
  };

  const edit = async (id: string) => {
    setError('');
    try { setEditing((await call<{ product: ProductForm }>(`products?id=${encodeURIComponent(id)}`)).product); } catch (problem) { setError(say(problem)); }
  };

  const ids = [...picked];
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="heading">Products</h1>
        <button type="button" className="btn-rani" onClick={() => setEditing({ ...NEW, category: categories.find((item) => slugify(item.title) === category)?.title ?? '' })}><Plus size={20} aria-hidden="true" />Naya product</button>
      </div>
      <WaitingPosts onDone={load} />
      <div className="grid gap-2 sm:grid-cols-2">
        <input type="search" aria-label="Product dhoondein" placeholder="Naam se dhoondein" value={query} onChange={(event) => { setQuery(event.target.value); setShown(STEP); }} className="field" />
        <select aria-label="Category" value={category} onChange={(event) => { setCategory(event.target.value); setShown(STEP); setPicked(new Set()); }} className="field">
          <option value="">Sab categories</option>
          {categories.filter((item) => !/wholesale/i.test(item.title)).map((item) => <option key={item.title} value={slugify(item.title)}>{item.title} ({item.count})</option>)}
          <option value="chupi">Chupi hui</option>
          <option value="wholesale">Wholesale (site par nahi dikhti)</option>
        </select>
      </div>
      <Notice text={message} />
      <Notice text={error} bad />
      {!products && !error && <p className="py-10 text-center text-muted">Products aa rahe hain...</p>}
      {products && (
        <div className="flex items-center justify-between text-sm">
          <p className="text-muted">{list.length} products</p>
          {list.length > 0 && <button type="button" className="px-2 py-2 font-bold text-rani" onClick={() => setPicked(picked.size === list.length ? new Set() : new Set(list.map((product) => product.id)))}>{picked.size === list.length ? 'Koi na chunein' : `Sab ${list.length} chunein`}</button>}
        </div>
      )}
      <ul className={`divide-y divide-line rounded-2xl bg-white ring-1 ring-line ${picked.size ? 'mb-28' : ''}`}>
        {list.slice(0, shown).map((product) => (
          <li key={product.id} className="flex items-center gap-2 p-2 pr-3">
            <label className="grid size-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" aria-label={`${product.title} chunein`} checked={picked.has(product.id)} onChange={() => toggle(product.id)} className="size-5 accent-rani" /></label>
            <button type="button" onClick={() => edit(product.id)} className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left">
              <Photo src={product.photo} alt="" ratio={1} className={`!w-14 shrink-0 rounded-lg ${product.hidden ? 'opacity-40' : ''}`} />
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[.95rem] leading-snug">{product.title}</span>
                <span className="block text-sm text-muted">{product.category}{product.hidden && ', chupi hui'}{product.stock < 1 && ', khatam'}</span>
              </span>
              <strong className="shrink-0 tabular-nums">{rupees(product.price)}</strong>
            </button>
          </li>
        ))}
      </ul>
      {shown < list.length && <button type="button" className="btn-line w-full" onClick={() => setShown(shown + STEP)}>Aur dikhayein</button>}

      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(58px+var(--safe-b))] z-30 border-t border-line bg-white p-3 md:bottom-0">
          <div className="mx-auto max-w-4xl">
            <p className="mb-2 font-bold">{picked.size} chune hue</p>
            <div className="grid grid-cols-4 gap-2 text-sm">
              <BulkButton icon={FolderInput} label="Category badlein" onClick={() => setAsking('move')} />
              <BulkButton icon={EyeOff} label="Chupayein" onClick={() => run(() => call('products', 'PATCH', { ids, hidden: true }), `${ids.length} products chup gayi.`)} />
              <BulkButton icon={Eye} label="Dikhayein" onClick={() => run(() => call('products', 'PATCH', { ids, hidden: false }), `${ids.length} products dikhne lagi.`)} />
              <BulkButton icon={Trash2} label="Delete" danger onClick={() => setAsking('delete')} />
            </div>
          </div>
        </div>
      )}

      {asking === 'delete' && <Confirm title="Products delete karein?" text={`${ids.length} products hamesha ke liye delete ho jayengi. Deals ki list se bhi khud nikal jayengi.\n\nSirf kuch din ke liye hatana ho to "Chupayein" istemal karein.`} action={`${ids.length} delete karein`} busy={busy} onClose={() => setAsking(null)} onYes={() => run(() => call('products', 'DELETE', { ids }), `${ids.length} products delete ho gayi.`)} />}
      {asking === 'move' && (
        <Sheet title={`${ids.length} products kahan bhejein?`} onClose={() => setAsking(null)}>
          <ul className="divide-y divide-line">
            {categories.filter((item) => !/wholesale/i.test(item.title)).map((item) => <li key={item.title}><button type="button" disabled={busy} className="w-full py-3.5 text-left font-semibold" onClick={() => run(() => call('products', 'PATCH', { ids, category: item.title }), `${ids.length} products ${item.title} mein chali gayi.`)}>{item.title}</button></li>)}
          </ul>
        </Sheet>
      )}
      {editing && <ProductEditor start={editing} categories={categories.map((item) => item.title).filter((title) => !/wholesale/i.test(title))} onClose={() => setEditing(null)} onSaved={(text) => { setEditing(null); setMessage(text); void load(); }} />}
    </div>
  );
}

/** Posts that Claude prepared in the code, waiting for the owner's press. */
function WaitingPosts({ onDone }: { onDone: () => void }) {
  const [posts, setPosts] = useState<WaitingPost[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { call<{ posts: WaitingPost[] }>('posts').then((data) => setPosts(data.posts)).catch(() => undefined); }, []);
  if (!posts.length) return null;
  const publish = async () => {
    setError('');
    for (const [index, post] of posts.entries()) {
      setBusy(`${index + 1} / ${posts.length} lag rahi hai...`);
      try {
        await call('posts', 'POST', { id: post.id });
        setPosts((left) => left.filter((item) => item !== post));
      } catch (problem) { setError(say(problem)); break; }
    }
    setBusy('');
    onDone();
  };
  return (
    <section aria-label="Taiyar posts" className="space-y-3 rounded-2xl bg-leaf-wash p-4">
      <p className="font-bold">{posts.length} {posts.length > 1 ? 'nayi posts taiyar hain' : 'nayi post taiyar hai'}</p>
      <ul className="no-bar flex gap-3 overflow-x-auto">{posts.map((post) => <li key={post.id} className="w-24 shrink-0 text-sm"><Photo src={post.photo} alt={post.title} ratio={1} className="rounded-lg" /><span className="line-clamp-2">{post.title}</span><strong>{rupees(post.price)}</strong></li>)}</ul>
      <Notice text={error} bad />
      <button type="button" className="btn w-full bg-leaf text-white" disabled={Boolean(busy)} onClick={publish}>{busy || 'Site par lagayein'}</button>
    </section>
  );
}

function BulkButton({ icon: Icon, label, onClick, danger = false }: { icon: typeof Eye; label: string; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border px-1 font-semibold leading-tight ${danger ? 'border-rani text-rani-dark' : 'border-ink/20'}`}><Icon size={18} aria-hidden="true" />{label}</button>;
}

'use client';

import { ChevronDown, ChevronUp, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { AdminCategory } from '@/app/api/admin/categories/route';
import Photo from '@/components/store/Photo';
import Sheet from '@/components/store/Sheet';
import { call, say, uploadPhoto } from './api';
import { counted, Label, Notice, Said } from './ui';

export default function CategoriesTab() {
  const [categories, setCategories] = useState<AdminCategory[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [deleting, setDeleting] = useState<string[] | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try { setCategories((await call<{ categories: AdminCategory[] }>('categories')).categories); } catch (problem) { setError(say(problem)); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- loading from the server
  useEffect(() => { void load(); }, [load]);

  const done = (text: string) => { setMessage(text); setError(''); setEditing(null); setDeleting(null); setPicked(new Set()); void load(); };

  const move = async (index: number, by: number) => {
    const next = [...(categories ?? [])];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setCategories(next);
    try { await call('categories', 'PATCH', { order: next.map(({ id, title }) => ({ id, title })) }); setError(''); setMessage('Nayi tarteeb save ho gayi.'); if (next.some((item) => !item.id)) void load(); } catch (problem) { setError(say(problem)); void load(); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="heading">Categories</h1>
        <button type="button" className="btn-main" onClick={() => setEditing({ id: '', title: '', photo: '', cover: '', hidden: false, closed: false, count: 0 })}><Plus size={20} aria-hidden="true" />Nayi</button>
      </div>
      <Said text={message} error={error} />
      {!categories && !error && <p className="py-10 text-center text-muted">Categories aa rahi hain...</p>}
      <ul className={`divide-y divide-line rounded-2xl bg-white ring-1 ring-line ${picked.size ? 'mb-24' : ''}`}>
        {categories?.map((category, index) => (
          <li key={category.title} className="flex flex-wrap items-center gap-x-1 py-2 pl-1 pr-2">
            <label className="grid size-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" aria-label={`${category.title} chunein`} checked={picked.has(category.title)} onChange={() => setPicked((before) => { const next = new Set(before); if (!next.delete(category.title)) next.add(category.title); return next; })} className="size-5 accent-mor" /></label>
            <span className="block w-12 shrink-0">{category.cover && <Photo src={category.cover} alt="" ratio={1} className={`rounded-lg ${category.closed ? 'opacity-40' : ''}`} />}</span>
            <p className="min-w-[150px] flex-1 ps-1.5 leading-tight"><strong className="block [overflow-wrap:anywhere]">{category.title}</strong><span className="text-sm text-muted">{counted(category.count, 'product', 'products')}{category.hidden && ', home par chupi'}</span>{category.closed && <span className="block text-sm font-semibold text-mor-dark">Site par nahi dikhti</span>}</p>
            <div className="ms-auto flex gap-1">
              <button type="button" aria-label={`${category.title} upar`} disabled={index === 0} onClick={() => move(index, -1)} className="grid h-11 w-10 place-items-center disabled:opacity-20"><ChevronUp size={20} aria-hidden="true" /></button>
              <button type="button" aria-label={`${category.title} neeche`} disabled={index === categories.length - 1} onClick={() => move(index, 1)} className="grid h-11 w-10 place-items-center disabled:opacity-20"><ChevronDown size={20} aria-hidden="true" /></button>
              <button type="button" aria-label={`${category.title} badlein`} onClick={() => setEditing(category)} className="grid h-11 w-10 place-items-center"><Pencil size={18} aria-hidden="true" /></button>
              <button type="button" aria-label={`${category.title} delete karein`} onClick={() => setDeleting([category.title])} className="grid h-11 w-10 place-items-center text-mor-dark"><Trash2 size={18} aria-hidden="true" /></button>
            </div>
          </li>
        ))}
      </ul>
      {picked.size > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(58px+var(--safe-b))] z-30 border-t border-line bg-white p-3 md:bottom-0">
          <button type="button" className="btn-main mx-auto flex w-full max-w-4xl" onClick={() => setDeleting([...picked])}><Trash2 size={19} aria-hidden="true" />{picked.size} categories delete karein</button>
        </div>
      )}
      {editing && <Editor start={editing} onClose={() => setEditing(null)} onDone={done} />}
      {deleting && categories && <DeleteSheet titles={deleting} all={categories} onClose={() => setDeleting(null)} onDone={done} />}
    </div>
  );
}

function Editor({ start, onClose, onDone }: { start: AdminCategory; onClose: () => void; onDone: (text: string) => void }) {
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const save = async () => {
    setBusy('Save ho raha hai...');
    setError('');
    try { await call('categories', 'POST', { ...form, was: start.title }); onDone('Category save ho gayi.'); } catch (problem) { setError(say(problem)); setBusy(''); }
  };
  return (
    <Sheet title={start.title ? 'Category badlein' : 'Nayi category'} onClose={onClose} footer={<button type="button" className="btn-main w-full" disabled={Boolean(busy)} onClick={save}>{busy || 'Save karein'}</button>}>
      <div className="space-y-5">
        <Notice text={error} bad />
        <Label text="Naam"><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="field" /></Label>
        <div>
          <p className="mb-1.5 font-bold">Photo <span className="ml-1 text-sm font-normal text-muted">Na dein to category ki nayi cheez ki photo khud lag jati hai.</span></p>
          <div className="flex items-center gap-3">
            {form.photo && <Photo src={form.photo} alt="" ratio={1} className="!w-24 rounded-xl" />}
            <button type="button" className="btn-line" disabled={Boolean(busy)} onClick={() => file.current?.click()}>Photo chunein</button>
            {form.photo && <button type="button" className="py-2 font-bold text-mor-dark" onClick={() => setForm({ ...form, photo: '' })}>Hatayein</button>}
          </div>
          <input ref={file} type="file" accept="image/*" hidden aria-label="Category photo" onChange={async (event) => {
            const chosen = event.target.files?.[0];
            event.target.value = '';
            if (!chosen) return;
            setBusy('Photo ja rahi hai...');
            try { const photo = await uploadPhoto(chosen); setForm((before) => ({ ...before, photo: photo.url })); } catch (problem) { setError(say(problem)); }
            setBusy('');
          }} />
        </div>
        <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" checked={form.hidden} onChange={(event) => setForm({ ...form, hidden: event.target.checked })} className="size-5 accent-mor" />Home par na dikhayein</label>
      </div>
    </Sheet>
  );
}

function DeleteSheet({ titles, all, onClose, onDone }: { titles: string[]; all: AdminCategory[]; onClose: () => void; onDone: (text: string) => void }) {
  const [moveTo, setMoveTo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const count = all.filter((item) => titles.includes(item.title)).reduce((sum, item) => sum + item.count, 0);
  const run = async (body: object) => {
    setBusy(true);
    setError('');
    try { await call('categories', 'DELETE', { titles, ...body }); onDone(`${titles.length} ${titles.length > 1 ? 'categories' : 'category'} delete ho gayi.`); } catch (problem) { setError(say(problem)); setBusy(false); }
  };
  return (
    <Sheet title={titles.length > 1 ? `${titles.length} categories delete` : `${titles[0]} delete`} onClose={onClose}>
      <div className="space-y-5">
        <Notice text={error} bad />
        {titles.length > 1 && <p>{titles.join(', ')}</p>}
        {count === 0 ? (
          <button type="button" className="btn-main w-full" disabled={busy} onClick={() => run({ deleteProducts: true })}>{busy ? 'Ho raha hai...' : 'Delete karein'}</button>
        ) : (
          <>
            <p className="text-lg">Is mein <strong>{counted(count, 'product', 'products')}</strong> hain. Un ka kya karein?</p>
            <div className="space-y-2 rounded-xl p-4 ring-1 ring-line">
              <Label text="Doosri category mein bhejein"><select value={moveTo} onChange={(event) => setMoveTo(event.target.value)} className="field"><option value="">Category chunein</option>{all.filter((item) => !titles.includes(item.title)).map((item) => <option key={item.title}>{item.title}</option>)}</select></Label>
              <button type="button" className="btn-dark w-full" disabled={busy || !moveTo} onClick={() => run({ moveTo })}>{busy ? 'Ho raha hai...' : 'Products bhej kar category delete'}</button>
            </div>
            <div className="space-y-2 rounded-xl p-4 ring-1 ring-mor/40">
              <p className="font-bold">Ya sab hamesha ke liye hata dein</p>
              <button type="button" className="btn-main w-full" disabled={busy} onClick={() => run({ deleteProducts: true })}>{busy ? 'Ho raha hai...' : `${counted(count, 'product', 'products')} samait delete`}</button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}

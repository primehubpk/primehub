'use client';

import { Check, ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Sheet from '@/components/store/Sheet';
import type { ProductForm } from '@/lib/products';
import { call, fewAtOnce, say, type UploadedPhoto, uploadPhoto } from './api';
import SizePicker from './SizePicker';
import { counted, Label, Notice } from './ui';

const MOST = 60;
type Shot = { key: string; file: File; preview: string; photo?: UploadedPhoto; error: string; title: string; price: number };

/** Many photos at once, each a post of its own. What they share is written once; a name or price of its own goes beside the photo. */
export default function BulkUpload({ categories, start, onClose, onSaved }: { categories: string[]; start: string; onClose: () => void; onSaved: (text: string) => void }) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [form, setForm] = useState({ title: '', category: start, price: 0, oldPrice: 0, stock: 30, description: '', sizes: [] as string[] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const files = useRef<HTMLInputElement>(null);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const set = (change: Partial<typeof form>) => setForm((before) => ({ ...before, ...change }));
  const change = (key: string, next: Partial<Shot>) => setShots((list) => list.map((shot) => (shot.key === key ? { ...shot, ...next } : shot)));
  const send = (list: Shot[]) => fewAtOnce(list, async (shot) => {
    change(shot.key, { error: '' });
    try { change(shot.key, { photo: await uploadPhoto(shot.file) }); } catch (problem) { change(shot.key, { error: say(problem) }); }
  });
  const add = (chosen: FileList | null) => {
    const room = MOST - shots.length;
    const list = [...(chosen ?? [])].slice(0, room).map((file, index): Shot => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return { key: `${Date.now()}-${index}`, file, preview, error: '', title: '', price: 0 };
    });
    setError((chosen?.length ?? 0) > room ? `Ek dafa mein ${MOST} photos tak. Baqi is ke baad lagayein.` : '');
    setShots((before) => [...before, ...list]);
    void send(list);
  };

  const sent = shots.filter((shot) => shot.photo).length;
  const failed = shots.filter((shot) => shot.error);
  const waiting = shots.length - sent - failed.length;
  const save = async () => {
    const ready = shots.filter((shot) => shot.photo);
    if (!form.category) { setError('Category chunein.'); return; }
    if (ready.some((shot) => !(shot.price || form.price))) { setError('Qeemat likhein.'); return; }
    if (ready.some((shot) => (shot.title.trim() || form.title.trim()).length < 3)) { setError('Naam likhein.'); return; }
    setBusy(true);
    setError('');
    try {
      const products = ready.map((shot): ProductForm => ({ ...form, title: shot.title.trim() || form.title, price: shot.price || form.price, oldPrice: shot.price ? 0 : form.oldPrice, photos: [shot.photo!], hidden: false }));
      await call('products', 'POST', { products });
      onSaved(`${counted(products.length, 'product', 'products')} site par lag gaye.`);
    } catch (problem) { setError(say(problem)); setBusy(false); }
  };
  const number = (name: 'price' | 'oldPrice' | 'stock') => ({ type: 'number', inputMode: 'numeric' as const, min: 0, value: form[name] || '', onChange: (event: React.ChangeEvent<HTMLInputElement>) => set({ [name]: Number(event.target.value) }), className: 'field tabular-nums' });
  const label = busy ? 'Save ho raha hai...' : waiting > 0 ? `Photos ja rahi hain ${sent} / ${shots.length}` : sent ? `${counted(sent, 'product', 'products')} site par lagayein` : 'Pehle photos chunein';

  return (
    <Sheet title="Bohat si photos" wide onClose={onClose} footer={<button type="button" className="btn-main w-full" disabled={busy || waiting > 0 || !sent} onClick={save}>{label}</button>}>
      <div className="space-y-5">
        <Notice text={error} bad />
        <button type="button" onClick={() => files.current?.click()} disabled={busy || shots.length >= MOST} className="grid min-h-[96px] w-full place-items-center rounded-2xl border-2 border-dashed border-ink/25 bg-white font-bold"><span className="grid justify-items-center gap-1"><ImagePlus size={26} aria-hidden="true" />{shots.length ? 'Aur photos chunein' : 'Photos chunein'}<span className="text-sm font-normal text-muted">Har photo apni alag post banegi. Photo poori rehti hai.</span></span></button>
        <input ref={files} type="file" accept="image/*" multiple hidden aria-label="Bohat si photos" onChange={(event) => { add(event.target.files); event.target.value = ''; }} />
        {shots.length > 0 && (
          <div>
            <div role="progressbar" aria-label="Photos" aria-valuemin={0} aria-valuemax={shots.length} aria-valuenow={sent} className="h-2 overflow-hidden rounded-full bg-line"><span className="block h-full rounded-full bg-mor transition-[width] duration-300" style={{ width: `${(sent / shots.length) * 100}%` }} /></div>
            <p className="mt-1.5 flex min-h-[32px] items-center justify-between gap-3 text-sm"><span className="text-muted">{sent} / {shots.length} photos pohanch gayin</span>{failed.length > 0 && waiting === 0 && <button type="button" onClick={() => void send(failed)} className="font-bold text-mor underline underline-offset-4">{failed.length} dobara bhejein</button>}</p>
          </div>
        )}
        <fieldset className="space-y-4">
          <legend className="mb-3 font-display text-xl">Sab ke liye</legend>
          <Label text="Naam"><input value={form.title} placeholder="Jaise Velvet Metal Bangles" onChange={(event) => set({ title: event.target.value })} className="field" /></Label>
          <Label text="Category"><select value={form.category} onChange={(event) => set({ category: event.target.value })} className="field"><option value="">Chunein</option>{categories.map((title) => <option key={title}>{title}</option>)}</select></Label>
          <div className="grid grid-cols-3 gap-3">
            <Label text="Qeemat"><input {...number('price')} /></Label>
            <Label text="Purani"><input {...number('oldPrice')} /></Label>
            <Label text="Stock"><input {...number('stock')} /></Label>
          </div>
          <SizePicker sizes={form.sizes} onChange={(sizes) => set({ sizes })} />
        </fieldset>
        {shots.length > 0 && (
          <section>
            <h3 className="mb-1 font-display text-xl">Kisi ka naam ya qeemat alag ho to</h3>
            <ul className="divide-y divide-line">
              {shots.map((shot) => (
                <li key={shot.key} className="flex items-center gap-3 py-2.5">
                  <span className="relative block size-[72px] shrink-0 overflow-hidden rounded-xl bg-white ring-1 ring-line">
                    {/* eslint-disable-next-line @next/next/no-img-element -- a picture from his own phone */}
                    <img src={shot.preview} alt="" className={`size-full object-contain ${shot.photo ? '' : 'opacity-50'}`} />
                    {shot.photo && <span className="absolute bottom-1 end-1 grid size-5 place-items-center rounded-full bg-mor text-white"><Check size={13} aria-label="Pohanch gayi" /></span>}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <input aria-label="Is photo ka naam" placeholder={form.title || 'Naam'} value={shot.title} onChange={(event) => change(shot.key, { title: event.target.value })} className="h-11 w-full rounded-lg border border-ink/20 bg-white px-2.5" />
                    {shot.error ? <button type="button" onClick={() => void send([shot])} className="flex min-h-[40px] items-center gap-1.5 text-start text-sm font-bold text-mor-dark"><RotateCcw size={16} aria-hidden="true" />{shot.error} Dobara bhejein</button>
                      : <input type="number" inputMode="numeric" min={0} aria-label="Is photo ki qeemat" placeholder={form.price ? String(form.price) : 'Qeemat'} value={shot.price || ''} onChange={(event) => change(shot.key, { price: Number(event.target.value) })} className="h-11 w-28 rounded-lg border border-ink/20 bg-white px-2.5 font-bold tabular-nums" />}
                  </div>
                  <button type="button" aria-label="Photo hatayein" disabled={busy} onClick={() => setShots((list) => list.filter((item) => item.key !== shot.key))} className="grid size-11 shrink-0 place-items-center text-mor-dark"><Trash2 size={18} aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}

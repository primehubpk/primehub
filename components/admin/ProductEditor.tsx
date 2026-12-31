'use client';

import { ArrowLeft, ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import Photo from '@/components/store/Photo';
import Sheet from '@/components/store/Sheet';
import type { ProductForm } from '@/lib/products';
import { KIDS_SIZES, LADIES_SIZES } from '@/lib/sizes';
import { call, say, uploadPhoto } from './api';
import { Confirm, Label, Notice } from './ui';

export default function ProductEditor({ start, categories, onClose, onSaved }: { start: ProductForm; categories: string[]; onClose: () => void; onSaved: (message: string) => void }) {
  const [form, setForm] = useState(start);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  const files = useRef<HTMLInputElement>(null);
  const set = (change: Partial<ProductForm>) => setForm((before) => ({ ...before, ...change }));
  const number = (name: 'price' | 'oldPrice' | 'stock') => ({ type: 'number', inputMode: 'numeric' as const, min: 0, value: form[name] || (name === 'stock' ? form.stock : ''), onChange: (event: React.ChangeEvent<HTMLInputElement>) => set({ [name]: Number(event.target.value) }), className: 'field tabular-nums' });

  const addPhotos = async (list: FileList | null) => {
    setError('');
    for (const [index, file] of [...(list ?? [])].entries()) {
      setBusy(`Photo ${index + 1} ja rahi hai...`);
      try {
        const photo = await uploadPhoto(file);
        setForm((before) => ({ ...before, photos: [...before.photos, photo] }));
      } catch (problem) { setError(say(problem)); }
    }
    setBusy('');
  };

  const save = async () => {
    setBusy('Save ho raha hai...');
    setError('');
    try { await call('products', 'POST', form); onSaved('Product save ho gayi.'); } catch (problem) { setError(say(problem)); setBusy(''); }
  };

  const toggleSizes = (sizes: string[]) => set({ sizes: sizes.every((size) => form.sizes.includes(size)) ? form.sizes.filter((size) => !sizes.includes(size)) : [...new Set([...form.sizes, ...sizes])] });

  return (
    <Sheet title={form.id ? 'Product badlein' : 'Naya product'} onClose={onClose} wide footer={<button type="button" className="btn-rani w-full" disabled={Boolean(busy)} onClick={save}>{busy || 'Save karein'}</button>}>
      <div className="space-y-5">
        <Notice text={error} bad />
        <div>
          <p className="mb-1.5 font-bold">Photos <span className="ml-1 text-sm font-normal text-muted">Pehli photo sab se upar aati hai. Photo poori rehti hai.</span></p>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {form.photos.map((photo, index) => (
              <li key={photo.url} className="overflow-hidden rounded-xl ring-1 ring-line">
                <Photo src={photo.url} alt={`Photo ${index + 1}`} ratio={1} className="!bg-white" />
                <div className="flex justify-between bg-white">
                  <button type="button" aria-label="Pehle layein" disabled={index === 0} onClick={() => { const next = [...form.photos]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; set({ photos: next }); }} className="grid size-11 place-items-center disabled:opacity-25"><ArrowLeft size={18} aria-hidden="true" /></button>
                  <button type="button" aria-label="Photo hatayein" onClick={() => set({ photos: form.photos.filter((item) => item !== photo) })} className="grid size-11 place-items-center text-rani-dark"><Trash2 size={18} aria-hidden="true" /></button>
                </div>
              </li>
            ))}
            <li><button type="button" onClick={() => files.current?.click()} disabled={Boolean(busy)} className="grid h-full min-h-[120px] w-full place-items-center rounded-xl border-2 border-dashed border-ink/25 text-sm font-semibold"><span className="grid justify-items-center gap-1"><ImagePlus aria-hidden="true" />Photo lagayein</span></button></li>
          </ul>
          <input ref={files} type="file" accept="image/*" multiple hidden aria-label="Photos" onChange={(event) => { void addPhotos(event.target.files); event.target.value = ''; }} />
        </div>
        <Label text="Naam"><input value={form.title} onChange={(event) => set({ title: event.target.value })} className="field" /></Label>
        <Label text="Category"><select value={form.category} onChange={(event) => set({ category: event.target.value })} className="field"><option value="">Chunein</option>{[...new Set([form.category, ...categories])].filter(Boolean).map((title) => <option key={title}>{title}</option>)}</select></Label>
        <div className="grid grid-cols-3 gap-3">
          <Label text="Qeemat"><input {...number('price')} /></Label>
          <Label text="Purani"><input {...number('oldPrice')} /></Label>
          <Label text="Stock"><input {...number('stock')} /></Label>
        </div>
        <div>
          <p className="mb-1.5 font-bold">Sizes <span className="ml-1 text-sm font-normal text-muted">Jewellery ya bag par khali chhor dein.</span></p>
          {[{ name: 'Ladies sab', sizes: LADIES_SIZES }, { name: 'Bachi sab', sizes: KIDS_SIZES }].map((group) => (
            <div key={group.name} className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => toggleSizes(group.sizes)} className="chip border-transparent px-1 text-rani underline underline-offset-4">{group.name}</button>
              {group.sizes.map((size) => <button key={size} type="button" aria-pressed={form.sizes.includes(size)} onClick={() => toggleSizes([size])} className={`chip min-w-[52px] ${form.sizes.includes(size) ? 'border-rani bg-rani text-white' : 'border-ink/25 bg-white'}`}>{size}</button>)}
            </div>
          ))}
        </div>
        <Label text="Tafseel" hint="Zaroori nahi"><textarea rows={4} value={form.description} onChange={(event) => set({ description: event.target.value })} className="field py-3" /></Label>
        <label className="flex min-h-[44px] items-center gap-3 font-bold"><input type="checkbox" checked={form.hidden} onChange={(event) => set({ hidden: event.target.checked })} className="size-5 accent-rani" />Abhi site par na dikhayein</label>
        {form.id && <button type="button" onClick={() => setAsking(true)} className="btn w-full text-rani-dark"><Trash2 size={18} aria-hidden="true" />Ye product delete karein</button>}
      </div>
      {asking && <Confirm title="Product delete karein?" text={`"${form.title}" hamesha ke liye delete ho jayegi.`} action="Delete karein" busy={Boolean(busy)} onClose={() => setAsking(false)} onYes={async () => { setBusy('Delete...'); try { await call('products', 'DELETE', { ids: [form.id] }); onSaved('Product delete ho gayi.'); } catch (problem) { setError(say(problem)); setBusy(''); setAsking(false); } }} />}
    </Sheet>
  );
}

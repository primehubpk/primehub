'use client';

import { Camera, Images } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { loadCards } from '@/lib/catalogClient';
import { whatsappLink } from '@/lib/text';
import { imageToken } from '@/lib/imageToken';
import type { Card } from '@/lib/types';
import { productPath } from '@/lib/site';
import { openDesign, useUi } from '@/lib/ui';
import { learnNew, rank, readPhoto, ready, sameDesigns, warmUp } from '@/lib/visualSearch';
import { Wall } from './ProductCard';
import Sheet from './Sheet';
import { useStoreInfo } from './StoreContext';

const SHOWN = 24;

type Result = { same: Card[]; similar: Card[] };
type State = { step: 'start' | 'loading' | 'searching' | 'offline' | 'unreadable' } | { step: 'done'; result: Result };

export default function PhotoSearch() {
  const close = () => useUi.getState().setPhotoSearch(false);
  const { whatsapp } = useStoreInfo();
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState('');
  const [state, setState] = useState<State>({ step: 'start' });

  useEffect(() => { warmUp(); }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function search(file: File | undefined) {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setState({ step: 'loading' });
    let cards: Card[];
    try {
      [cards] = await Promise.all([loadCards(), ready()]);
    } catch {
      setState({ step: 'offline' });
      return;
    }
    setState({ step: 'searching' });
    try {
      const byId = new Map(cards.map((card) => [card.id, card]));
      const looks = await readPhoto(file);
      const show = async () => {
        const found = (await rank(looks)).filter((item) => byId.has(item.id)).slice(0, SHOWN);
        const same = new Set(sameDesigns(found).map((item) => item.id));
        const pick = (wanted: boolean) => found.filter((item) => same.has(item.id) === wanted).map((item) => byId.get(item.id)!);
        setState({ step: 'done', result: { same: pick(true), similar: pick(false) } });
      };
      await show();
      if (await learnNew(cards.map((card) => card.id), (id) => `/api/meta/catalog/image/${imageToken(id)}`)) await show();
    } catch {
      setState({ step: 'unreadable' });
    }
  }

  const onFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    void search(file);
  };

  const result = state.step === 'done' ? state.result : null;
  // A found design opens over the results, so back leads to the results again.
  const open = (href: string) => {
    const cards = result ? [...result.same, ...result.similar] : [];
    const card = cards.find((item) => productPath(item.id) === href);
    if (card) openDesign(card, cards);
    return Boolean(card);
  };
  const nothing = result && !result.same.length && !result.similar.length;
  const status = {
    start: 'Kisi bhi choori ki photo ya screenshot dein, chahe kisi aur dukaan ki ho.',
    loading: 'Tayyari ho rahi hai. Pehli dafa thora waqt lagta hai...',
    searching: 'Us jaisi choorian dhoond rahe hain...',
    offline: 'Internet kamzor hai, search nahi khuli. Dobara photo dein.',
    unreadable: 'Ye photo nahi khuli. Doosri photo ya screenshot dein.',
    done: nothing ? 'Is jaisi choori abhi nahi mili.' : '',
  }[state.step];

  return (
    <Sheet title="Photo se dhoondein" onClose={close} wide onLink={open}>
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-main px-3" onClick={() => camera.current?.click()}><Camera size={20} aria-hidden="true" /> Photo lein</button>
        <button type="button" className="btn-line px-3" onClick={() => gallery.current?.click()}><Images size={20} aria-hidden="true" /> Gallery</button>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={onFile} aria-label="Camera" />
        <input ref={gallery} type="file" accept="image/*" hidden onChange={onFile} aria-label="Gallery" />
      </div>
      <div className="mt-4 flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- the customer's own photo, only on this phone */}
        {preview && <img src={preview} alt="Aap ki photo" className="max-h-32 max-w-[40%] rounded-lg" />}
        <p role="status" className="text-muted">{status}</p>
      </div>
      {result?.same.length ? <><h3 className="mb-3 mt-6 font-display text-2xl">Yehi design</h3><Wall cards={result.same} /></> : null}
      {result?.similar.length ? <><h3 className="mb-3 mt-6 font-display text-2xl">{result.same.length ? 'Us se milti julti' : 'Sab se zyada milti julti'}</h3><Wall cards={result.similar} /></> : null}
      {result && <a className="btn-line mt-6 w-full" href={whatsappLink(whatsapp, 'Assalam o Alaikum, mujhe is design ki choorian chahiye. Main photo bhej rahi hoon.')} target="_blank" rel="noopener noreferrer">Ye photo WhatsApp par bhejein</a>}
    </Sheet>
  );
}

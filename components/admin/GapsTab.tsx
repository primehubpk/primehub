'use client';

import { useEffect, useState } from 'react';
import Photo from '@/components/store/Photo';
import { UNITS } from '@/lib/details';
import type { Gap, Gaps } from '@/lib/gaps';
import { rupees } from '@/lib/text';
import { call, say } from './api';
import { Notice } from './ui';

const STEP = 30;
type Done = { text: string; undo?: string };

/** What only the owner knows, each beside its photo: how many are in a packet, and which price is right. */
export default function GapsTab() {
  const [gaps, setGaps] = useState<Gaps | null>(null);
  const [view, setView] = useState<'counts' | 'prices'>('counts');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(STEP);
  const [unit, setUnit] = useState<string>('choorian');
  const [busy, setBusy] = useState('');
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState('');

  const load = () => call<Gaps>('gaps').then(setGaps).catch((problem) => setError(say(problem)));
  useEffect(() => { void load(); }, []);

  const save = async (id: string, body: object, text: string, undo = false) => {
    setBusy(id);
    setError('');
    setDone(null);
    try {
      await call('gaps', 'PATCH', { id, ...body });
      setGaps((now) => now && { ...now, counts: 'count' in body ? now.counts.filter((item) => item.id !== id) : now.counts, prices: 'price' in body ? now.prices.map((group) => group.filter((item) => item.id !== id)).filter((group) => group.length) : now.prices });
      setDone({ text, undo: undo ? id : undefined });
      setQuery('');
    } catch (problem) { setError(say(problem)); } finally { setBusy(''); }
  };
  const back = async (id: string) => {
    setBusy(id);
    try { await call('gaps', 'PATCH', { id, count: null }); setDone(null); await load(); } catch (problem) { setError(say(problem)); } finally { setBusy(''); }
  };
  const saveBoxes = async () => {
    setBusy('boxes');
    setError('');
    try { const { saved } = await call<{ saved: number }>('gaps', 'POST', {}); setDone({ text: `${saved} deal box ki qeemat save ho gayi.` }); await load(); } catch (problem) { setError(say(problem)); } finally { setBusy(''); }
  };

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const list = (gaps?.counts ?? []).filter((item) => words.every((word) => `ph-${item.no} ${item.title} ${item.category}`.toLowerCase().includes(word)));

  return (
    <div className="space-y-4">
      <h1 className="heading">Likhna baqi hai</h1>
      <div role="group" aria-label="Kya likhna hai" className="grid grid-cols-2 gap-1 rounded-2xl bg-white p-1 ring-1 ring-line">
        {([['counts', 'Tadaad likhni hai', gaps?.counts.length], ['prices', 'Same photo, do price', gaps?.prices.length]] as const).map(([key, label, count]) => (
          <button key={key} type="button" aria-pressed={view === key} onClick={() => { setView(key); setDone(null); setError(''); }} className={`min-h-[48px] rounded-xl px-2 text-[.95rem] font-bold leading-tight ${view === key ? 'bg-night text-white' : 'text-ink/75'}`}>{label}{count !== undefined && ` (${count})`}</button>
        ))}
      </div>
      <div className="sticky top-2 z-20 space-y-2 empty:hidden md:top-16">
        {done && <div role="status" className="flex items-center justify-between gap-3 rounded-xl bg-night p-3 font-semibold text-white shadow-lg"><span>{done.text}</span>{done.undo && <button type="button" disabled={Boolean(busy)} onClick={() => back(done.undo!)} className="min-h-[40px] shrink-0 rounded-lg bg-white/15 px-3 font-bold">Wapas lein</button>}</div>}
        <Notice text={error} bad />
      </div>
      {!gaps && !error && <p className="py-10 text-center text-muted">List aa rahi hai...</p>}

      {gaps && view === 'counts' && (
        <>
          <p className="text-muted">Photo dekhein, number likhein, Save dabayein. Site par foran aa jata hai.</p>
          <input type="search" aria-label="Product dhoondein" placeholder="PH number ya naam" value={query} onChange={(event) => { setQuery(event.target.value); setShown(STEP); }} className="field" />
          <ul className="space-y-3">{list.slice(0, shown).map((item) => <Row key={item.id} item={item}><CountForm item={item} start={item.box ? 'darjan' : unit} busy={Boolean(busy)} onSave={(count, chosen) => { if (!item.box) setUnit(chosen); void save(item.id, { count, unit: chosen }, `PH-${item.no}: ${count} ${chosen} save ho gaya.`, true); }} /></Row>)}</ul>
          {!list.length && <p className="py-10 text-center text-muted">{query ? 'Is naam ka kuch nahi mila.' : 'Sab ki tadaad likhi ja chuki hai.'}</p>}
          {list.length > shown && <button type="button" className="btn-line w-full" onClick={() => setShown(shown + STEP)}>Aur dikhayein ({list.length - shown})</button>}
        </>
      )}

      {gaps && view === 'prices' && (
        <>
          {gaps.boxes > 0 && (
            <div className="space-y-3 rounded-2xl bg-blush p-4">
              <p><strong>{gaps.boxes} deal box ki nayi qeemat</strong> customer ko theek dikhti hai, admin mein abhi purani hai. Ek dafa dabayein, dono jagah ek ho jayegi.</p>
              <button type="button" disabled={Boolean(busy)} onClick={saveBoxes} className="btn-main w-full">{busy === 'boxes' ? 'Save ho raha hai...' : 'Nayi qeemat save karein'}</button>
            </div>
          )}
          <p className="text-muted">Ek hi photo, alag qeemat. Jo sahi ho wo likh kar Save dabayein. Theek hai to waise hi Save dabayein.</p>
          {gaps.prices.map((group) => (
            <section key={group[0].id} aria-label="Same photo" className="rounded-2xl bg-white p-3 ring-2 ring-night/80">
              <ul className="divide-y divide-line">{group.map((item) => <Row key={item.id} item={item} flat><PriceForm item={item} busy={Boolean(busy)} onSave={(price) => save(item.id, { price }, `PH-${item.no}: ${rupees(price)} save ho gaya.`)} /></Row>)}</ul>
            </section>
          ))}
          {!gaps.prices.length && <p className="py-10 text-center text-muted">Sab qeematein theek ho gayin.</p>}
        </>
      )}
    </div>
  );
}

function Row({ item, flat = false, children }: { item: Gap; flat?: boolean; children: React.ReactNode }) {
  return (
    <li className={`flex items-start gap-3 ${flat ? 'py-3 first:pt-0 last:pb-0' : 'rounded-2xl bg-white p-3 ring-1 ring-line'}`}>
      <a href={item.photo} target="_blank" rel="noreferrer" aria-label={`PH-${item.no} ki photo bari karein`} className="w-28 shrink-0 md:w-36"><Photo src={item.photo} alt="" ratio={item.ratio} className="rounded-xl" /></a>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="flex items-baseline justify-between gap-2"><strong className="text-lg text-mor-dark">PH-{item.no}</strong><strong className="tabular-nums">{rupees(item.price)}</strong></p>
        <p className="text-[.92rem] leading-snug">{item.title}</p>
        {item.about && <p className="text-sm text-muted">{item.about}</p>}
        {children}
      </div>
    </li>
  );
}

const INPUT = 'h-12 min-w-0 rounded-xl border border-ink/25 bg-white px-2.5 text-lg font-bold tabular-nums';

function CountForm({ item, start, busy, onSave }: { item: Gap; start: string; busy: boolean; onSave: (count: number, unit: string) => void }) {
  const [count, setCount] = useState('');
  const [chosen, setChosen] = useState('');
  const unit = chosen || start;
  return (
    <form className="grid grid-cols-[4.2rem_1fr] gap-2" onSubmit={(event) => { event.preventDefault(); onSave(Number(count), unit); }}>
      <input type="number" inputMode="numeric" min={1} max={999} required aria-label={`PH-${item.no}: kitni`} placeholder="Kitni" value={count} onChange={(event) => setCount(event.target.value)} className={INPUT} />
      <select aria-label={`PH-${item.no}: kis hisaab se`} value={unit} onChange={(event) => setChosen(event.target.value)} className={INPUT}>{UNITS.map((name) => <option key={name}>{name}</option>)}</select>
      <button type="submit" disabled={busy || !count} className="btn-main col-span-2">Save</button>
    </form>
  );
}

function PriceForm({ item, busy, onSave }: { item: Gap; busy: boolean; onSave: (price: number) => void }) {
  const [price, setPrice] = useState(String(item.price));
  return (
    <form className="grid grid-cols-[1fr_auto] gap-2" onSubmit={(event) => { event.preventDefault(); onSave(Number(price)); }}>
      <input type="number" inputMode="numeric" min={10} max={100000} required aria-label={`PH-${item.no}: sahi qeemat`} value={price} onChange={(event) => setPrice(event.target.value)} className={INPUT} />
      <button type="submit" disabled={busy || !price} className="btn-main">Save</button>
    </form>
  );
}

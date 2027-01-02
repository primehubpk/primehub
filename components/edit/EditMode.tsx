'use client';

import { PencilLine } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { call, say } from '@/components/admin/api';
import ProductEditor from '@/components/admin/ProductEditor';
import { Notice } from '@/components/admin/ui';
import { useOwn, useT } from '@/components/store/Lang';
import Sheet from '@/components/store/Sheet';
import { loadCards } from '@/lib/catalogClient';
import { plainName } from '@/lib/details';
import { EN } from '@/lib/lang/en';
import { UR } from '@/lib/lang/ur';
import type { ProductForm } from '@/lib/products';
import { type Found, lineFor, textFinder } from '@/lib/siteText';

const LANGUAGE = { ro: 'Roman Urdu', en: 'English', ur: 'Urdu' };
const MARK = 'site-text';

type Product = { start: ProductForm; categories: string[] };

/** The text under the finger, or else the nearest one on the same line, so the whole line takes the tap. */
function textAt(target: Element, x: number, y: number): Text | null {
  const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const seen: Text[] = [];
  let beside: { node: Text; gap: number } | null = null;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (!node.data.trim()) continue;
    range.selectNodeContents(node);
    const boxes = [...range.getClientRects()].filter((box) => box.width > 1 && box.height > 1);
    if (boxes.some((box) => x >= box.left - 3 && x <= box.right + 3 && y >= box.top - 3 && y <= box.bottom + 3)) return node;
    if (boxes.length) seen.push(node);
    for (const box of boxes) {
      const gap = Math.max(box.left - x, x - box.right);
      if (y >= box.top - 6 && y <= box.bottom + 6 && (!beside || gap < beside.gap)) beside = { node, gap };
    }
  }
  if (beside) return beside.node;
  return seen.length === 1 && target.closest('a,button,label,summary') ? seen[0] : null;
}

/**
 * The Edit switch. On, a tap on any text opens it for changing instead of doing what it does for a
 * customer; a tap on a product's name, price or details opens that product. Off, the page is as
 * every customer sees it.
 */
export default function EditMode({ lines }: { lines: string[] }) {
  const t = useT();
  const own = useOwn();
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [line, setLine] = useState<{ found: Found; product: string } | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [message, setMessage] = useState('');
  const book = { ro: { words: {} }, en: EN, ur: UR }[t.lang];
  const find = useMemo(() => textFinder(t.lang, book, own, [...Object.keys(EN.words), ...lines.filter(Boolean), ...Object.keys(own)]), [t.lang, book, own, lines]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const openProduct = async (id: string) => {
    setLine(null);
    setMessage('Product khul raha hai...');
    try {
      const [{ product: start }, groups] = await Promise.all([call<{ product: ProductForm }>(`products?id=${encodeURIComponent(id)}`), call<{ categories: Array<{ title: string }> }>('categories')]);
      setProduct({ start, categories: groups.categories.map((item) => item.title).filter((title) => !/wholesale/i.test(title)) });
      setMessage('');
    } catch (problem) { setMessage(say(problem)); }
  };
  const saved = (text: string) => { setLine(null); setProduct(null); setMessage(text); router.refresh(); };

  /** What a tap on this text changes, if anything. */
  const open = useRef<(node: Text | null, target: Element) => void>(() => undefined);
  useEffect(() => {
    open.current = async (node, target) => {
      const text = node?.data ?? target.getAttribute('placeholder') ?? '';
      const found = find(text);
      const id = target.closest<HTMLElement>('[data-product]')?.dataset.product ?? '';
      if (found) { setLine({ found, product: '' }); return; }
      if (!id) { setMessage('Ye likhai yahan se nahi badalti. Admin ke Settings mein dekhein.'); return; }
      // In English and Urdu a name is a translation of the saved one, so it is a text like the others.
      if (t.lang !== 'ro' && target.closest('h1,h2,h3')) {
        const card = (await loadCards().catch(() => [])).find((item) => item.id === id);
        if (card) { const shown = text.replace(/\s+/g, ' ').trim(); setLine({ found: { keys: [plainName(card.title)], forms: [shown], form: 0, values: [], shown }, product: id }); return; }
      }
      void openProduct(id);
    };
  });

  const busy = Boolean(line || product);
  useEffect(() => {
    if (!on || busy) return;
    const tap = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target?.closest || target.closest('[data-edit-tools]')) return;
      const node = textAt(target, event.clientX, event.clientY);
      // Photos, arrows and the other things without words keep working, so he can move about.
      if (!node && !(target instanceof HTMLInputElement && target.placeholder)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      open.current(node, node?.parentElement ?? target);
    };
    window.addEventListener('click', tap, true);
    return () => window.removeEventListener('click', tap, true);
  }, [on, busy]);

  // The texts that can be changed get a colour, without touching the page itself.
  useEffect(() => {
    if (!on || typeof Highlight === 'undefined') return;
    let timer = 0;
    const paint = () => {
      const ranges: Range[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
        const parent = node.parentElement;
        if (!parent || !node.data.trim() || parent.closest('[data-edit-tools],script,style,option')) continue;
        if (!find(node.data) && !parent.closest('[data-product]')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        ranges.push(range);
      }
      CSS.highlights.set(MARK, new Highlight(...ranges));
    };
    const later = () => { window.clearTimeout(timer); timer = window.setTimeout(paint, 250); };
    paint();
    const watch = new MutationObserver(later);
    watch.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { watch.disconnect(); window.clearTimeout(timer); CSS.highlights.delete(MARK); };
  }, [on, find]);

  return (
    <div data-edit-tools dir="ltr">
      {on && <style>{`::highlight(${MARK}){background-color:#ffe7a3;color:#1c1917}`}</style>}
      <div className="fixed start-3 bottom-[calc(96px+var(--safe-b))] z-40 flex max-w-[calc(100vw-24px)] flex-col items-start gap-2 md:bottom-6">
        {(message || on) && <p role="status" className="rounded-xl bg-night px-3.5 py-2.5 text-sm font-semibold text-white shadow-lg">{message || 'Jo likhai badalni hai, us par tap karein.'}</p>}
        <button type="button" role="switch" aria-checked={on} onClick={() => { setOn(!on); setMessage(''); }} className={`flex h-12 items-center gap-2.5 rounded-full border-2 pe-2.5 ps-4 font-bold shadow-lg ${on ? 'border-genda bg-genda text-ink' : 'border-night bg-white text-night'}`}>
          <PencilLine size={19} aria-hidden="true" />Edit
          <span aria-hidden="true" className={`rounded-full px-2.5 py-1 text-xs ${on ? 'bg-night text-white' : 'bg-line text-ink/70'}`}>{on ? 'ON' : 'OFF'}</span>
        </button>
      </div>
      {line && <LineSheet found={line.found} lang={t.lang} changed={line.found.keys.some((key) => own[key] !== undefined)} onProduct={line.product ? () => openProduct(line.product) : undefined} onClose={() => setLine(null)} onSaved={saved} />}
      {product && <ProductEditor start={product.start} categories={product.categories} onClose={() => setProduct(null)} onSaved={saved} />}
    </div>
  );
}

function LineSheet({ found, lang, changed, onProduct, onClose, onSaved }: { found: Found; lang: keyof typeof LANGUAGE; changed: boolean; onProduct?: () => void; onClose: () => void; onSaved: (text: string) => void }) {
  const [text, setText] = useState(found.shown);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const send = async (next: string | null, done: string) => {
    setBusy(true);
    setError('');
    try { await call('texts', 'PUT', { lang, keys: found.keys, text: next }); onSaved(done); } catch (problem) { setError(say(problem)); setBusy(false); }
  };
  const save = () => {
    const next = lineFor(found, text);
    if (!text.trim()) setError('Likhai khali nahi ho sakti.');
    else if (next === null) setError(`"${found.values.map(([, value]) => value).join('" aur "')}" rehne dein. Ye hissa site khud lagati hai.`);
    else void send(next, 'Likhai badal gayi.');
  };
  return (
    <Sheet title="Likhai badlein" onClose={onClose} footer={<div className="grid grid-cols-2 gap-3"><button type="button" className="btn-line" disabled={busy} onClick={onClose}>Cancel</button><button type="button" className="btn-main" disabled={busy || text === found.shown} onClick={save}>{busy ? 'Save ho raha hai...' : 'Save'}</button></div>}>
      <div className="space-y-4">
        <Notice text={error} bad />
        <label className="block"><span className="mb-1.5 block font-bold">{LANGUAGE[lang]} mein</span><textarea autoFocus rows={3} maxLength={600} dir={lang === 'ur' ? 'rtl' : 'ltr'} value={text} onChange={(event) => setText(event.target.value)} className="field py-3" /></label>
        <p className="text-sm text-muted">Ye likhai site par jahan jahan hai, sab jagah badlegi. Doosri zubanon mein wahi rahegi.</p>
        {changed && <button type="button" className="btn-line w-full" disabled={busy} onClick={() => send(null, 'Purani likhai wapas aa gayi.')}>Purana wapas</button>}
        {onProduct && <button type="button" className="btn-line w-full" disabled={busy} onClick={onProduct}>Qeemat, photo ya tafseel badlein</button>}
      </div>
    </Sheet>
  );
}

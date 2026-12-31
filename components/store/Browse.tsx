'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Camera, Search, X } from 'lucide-react';
import { Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { inCategory } from '@/lib/catalog';
import { COLORS, hasColor } from '@/lib/colors';
import { loadCards } from '@/lib/catalogClient';
import { searchCards } from '@/lib/search';
import { ALL_SIZES, sizeInfo } from '@/lib/sizes';
import { track } from '@/lib/track';
import type { Card } from '@/lib/types';
import { useUi } from '@/lib/ui';
import { Wall } from './ProductCard';
import { things } from '@/lib/text';

const PAGE = 24;
const SORTS = { naya: 'Naya pehle', sasta: 'Sasta pehle', mehnga: 'Mehnga pehle' } as const;
type Sort = keyof typeof SORTS;
const isSort = (value: string): value is Sort => value in SORTS;

type Props = {
  /** First page, already in the HTML. */
  first: Card[];
  total: number;
  category?: string;
  dealsOnly?: boolean;
  tabs?: Array<{ slug: string; label: string }>;
  searchable?: boolean;
};

export default function Browse({ first, total, category, dealsOnly = false, tabs = [], searchable = false }: Props) {
  const [params, setParams] = useState(() => new URLSearchParams());
  const path = usePathname();
  const router = useRouter();
  const size = params.get('size') ?? '';
  const max = Number(params.get('max')) || 0;
  const color = params.get('rang') ?? '';
  const sortParam = params.get('sort') ?? '';
  const sort: Sort = isSort(sortParam) ? sortParam : 'naya';
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const words = useDeferredValue(query.trim());

  // The words in the address fill the box when the page opens or a link changes them.
  const readParams = (next: URLSearchParams) => {
    setParams(next);
    if (next.get('q') !== null) setQuery(next.get('q') ?? '');
    if (next.get('search') === '1') input.current?.focus();
  };

  const [all, setAll] = useState<Card[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(PAGE);
  const filtered = Boolean(size || color || max || words || sort !== 'naya');
  const needAll = filtered || shown > PAGE;

  useEffect(() => {
    if (!needAll || all) return;
    let live = true;
    loadCards().then((cards) => { if (live) { setAll(cards); setFailed(false); } }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [needAll, all]);

  // Keep what was searched in the address, so Back and sharing work.
  useEffect(() => {
    if (!searchable) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      next.delete('search');
      if (words) next.set('q', words); else next.delete('q');
      const url = `${window.location.pathname}${next.size ? `?${next}` : ''}`;
      if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
      if (words.length > 2) track('Search', [], { query: words });
    }, 700);
    return () => clearTimeout(timer);
  }, [words, searchable]);

  const list = useMemo(() => {
    if (!all) return first;
    let cards = all.filter((card) => (!category || inCategory(card, category)) && (!dealsOnly || card.deal));
    if (size) cards = cards.filter((card) => card.sizes.includes(size));
    if (color) cards = cards.filter((card) => hasColor(card, color));
    if (max) cards = cards.filter((card) => card.price <= max);
    if (words) cards = searchCards(cards, words);
    if (sort === 'sasta') cards = [...cards].sort((a, b) => a.price - b.price);
    if (sort === 'mehnga') cards = [...cards].sort((a, b) => b.price - a.price);
    // What is sold out goes last, never first.
    return [...cards.filter((card) => card.stock > 0), ...cards.filter((card) => card.stock < 1)];
  }, [all, first, category, dealsOnly, size, color, max, words, sort]);

  const waiting = needAll && !all && !failed;
  const found = all ? list.length : total;
  const page = list.slice(0, shown);

  const setParam = (name: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value); else next.delete(name);
    setShown(PAGE);
    router.replace(`${path}${next.size ? `?${next}` : ''}`, { scroll: false });
  };
  const clear = () => { setQuery(''); setShown(PAGE); router.replace(path, { scroll: false }); };

  // The next page loads by itself just before the end comes into view.
  const end = useRef<HTMLDivElement>(null);
  const more = shown < found;
  useEffect(() => {
    const node = end.current;
    if (!node || !more || waiting) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((count) => count + PAGE); }, { rootMargin: '900px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [more, waiting, shown]);

  return (
    <>
      <Suspense><ReadParams onChange={readParams} /></Suspense>
      {searchable && (
        <div className="wrap mt-4">
          <div className="relative">
            <Search size={20} aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setShown(PAGE); }}
              placeholder="Lal choori, dulhan, haar..."
              aria-label="Cheez dhoondein"
              enterKeyHint="search"
              className="field !rounded-full pl-12 pr-14 [&::-webkit-search-cancel-button]:hidden"
            />
            {query
              ? <button type="button" onClick={() => setQuery('')} aria-label="Search saaf karein" className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted"><X size={20} aria-hidden="true" /></button>
              : <button type="button" onClick={() => useUi.getState().setPhotoSearch(true)} aria-label="Photo se dhoondein" className="absolute right-1 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-rani"><Camera size={21} aria-hidden="true" /></button>}
          </div>
        </div>
      )}
      {tabs.length > 0 && (
        <nav aria-label="Qism" className="no-bar mt-3 flex gap-2 overflow-x-auto px-4 md:mx-auto md:max-w-store md:flex-wrap md:px-8">
          {tabs.map((tab) => <Link key={tab.slug} href={`/category/${tab.slug}`} className="chip shrink-0 border-ink/20 bg-white hover:border-ink">{tab.label}</Link>)}
        </nav>
      )}

      <div className="sticky top-14 z-20 mt-3 border-y border-line bg-page/95 md:top-[72px]">
        <div className="no-bar mx-auto flex max-w-store items-center gap-2 overflow-x-auto px-4 py-2 md:px-8">
          <Pick label="Size" value={size} onChange={(value) => setParam('size', value)} options={ALL_SIZES.map((item) => [item, `${item} (${sizeInfo(item).hint})`])} />
          <Pick label="Rang" value={color} onChange={(value) => setParam('rang', value)} options={COLORS.map((item) => [item.key, item.label])} />
          <Pick label="Budget" value={max ? String(max) : ''} onChange={(value) => setParam('max', value)} options={[['300', 'Rs 300 tak'], ['500', 'Rs 500 tak'], ['1000', 'Rs 1,000 tak'], ['2000', 'Rs 2,000 tak']]} />
          <Pick label="Tarteeb" value={sort === 'naya' ? '' : sort} onChange={(value) => setParam('sort', value)} options={(Object.keys(SORTS) as Sort[]).filter((key) => key !== 'naya').map((key) => [key, SORTS[key]])} />
          {filtered && <button type="button" onClick={clear} className="chip shrink-0 border-transparent px-2 text-rani">Saaf karein</button>}
          <p aria-live="polite" className="ml-auto shrink-0 pl-2 text-sm text-muted">{waiting ? 'Dekh rahe hain...' : things(found)}</p>
        </div>
      </div>

      <div className="wrap mt-4 min-h-[60vh] md:mt-6">
        <h2 className="sr-only">Cheezein</h2>
        {failed && (
          <p role="alert" className="rounded-xl bg-rani-wash p-4">
            Internet ruk gaya, poori list nahi khuli. <button type="button" className="font-bold text-rani underline" onClick={() => { setFailed(false); setAll(null); setShown((count) => count); void loadCards().then(setAll).catch(() => setFailed(true)); }}>Dobara koshish karein</button>
          </p>
        )}
        {all && list.length === 0
          ? (
            <div className="mx-auto max-w-sm py-16 text-center">
              <h2 className="font-display text-2xl">Is tarah ki cheez nahi mili</h2>
              <p className="mt-2 text-muted">Size ya budget badal kar dekhein, ya photo dikha dein.</p>
              <button type="button" onClick={clear} className="btn-rani mt-5">Sab cheezein dikhayein</button>
            </div>
          )
          : <div className={waiting && filtered ? 'opacity-40 transition-opacity' : ''}><Wall cards={page} eagerCount={4} /></div>}
        {more && !failed && <div ref={end} className="py-10 text-center text-muted">Aur aa rahi hain...</div>}
      </div>
    </>
  );
}

/** Kept apart so the products themselves stay in the page's HTML for Google and slow phones. */
function ReadParams({ onChange }: { onChange: (params: URLSearchParams) => void }) {
  const params = useSearchParams();
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; });
  useEffect(() => { latest.current(new URLSearchParams(params)); }, [params]);
  return null;
}

function Pick({ label, value, options, onChange }: { label: string; value: string; options: string[][]; onChange: (value: string) => void }) {
  return (
    <span className="relative shrink-0">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`chip h-11 max-w-[122px] cursor-pointer appearance-none truncate pr-8 ${value ? 'border-plum bg-plum text-white' : 'border-ink/20 bg-white'}`}
      >
        <option value="" className="bg-white text-ink">{label}</option>
        {options.map(([key, text]) => <option key={key} value={key} className="bg-white text-ink">{text}</option>)}
      </select>
      <span aria-hidden="true" className={`pointer-events-none absolute right-3 top-1/2 size-2 -translate-y-[70%] rotate-45 border-b-2 border-r-2 ${value ? 'border-white' : 'border-ink/60'}`} />
    </span>
  );
}

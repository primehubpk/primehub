'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { usePath } from '@/lib/path';
import { Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { inCategory } from '@/lib/catalog';
import { COLORS, hasColor } from '@/lib/colors';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { searchCards } from '@/lib/search';
import { ALL_SIZES, sizeInfo } from '@/lib/sizes';
import { track } from '@/lib/track';
import type { Card } from '@/lib/types';
import { typedNumber, useNumbers } from '@/lib/adminNumbers';
import { useUi } from '@/lib/ui';
import Endless from './Endless';
import { Wall } from './ProductCard';
import { things } from '@/lib/text';
import { useT } from './Lang';

const PAGE = 24;
const SORTS = { naya: 'Naya pehle', sasta: 'Sasta pehle', mehnga: 'Mehnga pehle' } as const;
type Sort = keyof typeof SORTS;
const isSort = (value: string): value is Sort => value in SORTS;

type Props = {
  /** First page, already in the HTML. */
  first: Card[];
  total: number;
  category?: string;
  searchable?: boolean;
};

export default function Browse({ first, total, category, searchable = false }: Props) {
  const t = useT();
  const [params, setParams] = useState(() => new URLSearchParams());
  const path = usePath();
  const router = useRouter();
  const size = params.get('size') ?? '';
  const max = Number(params.get('max')) || 0;
  const color = params.get('rang') ?? '';
  const sortParam = params.get('sort') ?? '';
  const sort: Sort = isSort(sortParam) ? sortParam : 'naya';
  // The box at the top of the page is the search box of this list too.
  const query = useUi((state) => state.query);
  const setQuery = (words: string) => useUi.setState({ query: words });
  const numbers = useNumbers((state) => state.numbers);
  const words = useDeferredValue(searchable ? query.trim() : '');

  // The words in the address fill the box when the page opens or a link changes them.
  const readParams = (next: URLSearchParams) => {
    setParams(next);
    if (searchable && next.get('q') !== null) setQuery(next.get('q') ?? '');
    if (next.get('search') === '1') document.getElementById('search')?.focus();
  };

  const [all, setAll] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useKept('list', PAGE);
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
      if (words.length > 2) { track('Search', [], { query: words }); useMine.getState().search(words); }
    }, 700);
    return () => clearTimeout(timer);
  }, [words, searchable]);

  const list = useMemo(() => {
    if (!all) return first;
    let cards = all.filter((card) => (!category || inCategory(card, category)));
    if (size) cards = cards.filter((card) => card.sizes.includes(size));
    if (color) cards = cards.filter((card) => hasColor(card, color));
    if (max) cards = cards.filter((card) => card.price <= max);
    const no = numbers ? typedNumber(words) : 0;
    if (words) cards = no ? cards.filter((card) => numbers?.[card.id] === no) : searchCards(cards, words);
    if (sort === 'sasta') cards = [...cards].sort((a, b) => a.price - b.price);
    if (sort === 'mehnga') cards = [...cards].sort((a, b) => b.price - a.price);
    // What is sold out goes last, never first.
    return [...cards.filter((card) => card.stock > 0), ...cards.filter((card) => card.stock < 1)];
  }, [all, first, category, size, color, max, words, sort, numbers]);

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
  }, [more, waiting, shown, setShown]);

  return (
    <>
      <Suspense><ReadParams onChange={readParams} /></Suspense>
      <div className="sticky top-[60px] z-20 mt-3 border-y border-line bg-page/95 md:top-[72px]">
        <div className="no-bar mx-auto flex max-w-store items-center gap-2 overflow-x-auto px-4 py-2 md:px-8">
          <Pick label={t('Size')} value={size} onChange={(value) => setParam('size', value)} options={ALL_SIZES.map((item) => [item, `${item} (${t(sizeInfo(item).hint)})`])} />
          <Pick label={t('Rang')} value={color} onChange={(value) => setParam('rang', value)} options={COLORS.map((item) => [item.key, t(item.label)])} />
          <Pick label={t('Budget')} value={max ? String(max) : ''} onChange={(value) => setParam('max', value)} options={[['300', t('{0} tak', 'Rs 300')], ['500', t('{0} tak', 'Rs 500')], ['1000', t('{0} tak', 'Rs 1,000')], ['2000', t('{0} tak', 'Rs 2,000')]]} />
          <Pick label={t('Tarteeb')} value={sort === 'naya' ? '' : sort} onChange={(value) => setParam('sort', value)} options={(Object.keys(SORTS) as Sort[]).filter((key) => key !== 'naya').map((key) => [key, t(SORTS[key])])} />
          {filtered && <button type="button" onClick={clear} className="chip shrink-0 border-transparent px-2 text-mor">{t('Saaf karein')}</button>}
          <p aria-live="polite" className="ms-auto shrink-0 ps-2 text-sm text-muted">{waiting ? t('Dekh rahe hain...') : t(things(found))}</p>
        </div>
      </div>

      <div className="wrap mt-4 min-h-[30vh] md:mt-6">
        <h2 className="sr-only">{t('Cheezein')}</h2>
        {failed && (
          <p role="alert" className="rounded-xl bg-mor-wash p-4">
            {t('Internet ruk gaya, poori list nahi khuli.')} <button type="button" className="font-bold text-mor underline" onClick={() => { setFailed(false); setAll(null); setShown((count) => count); void loadCards().then(setAll).catch(() => setFailed(true)); }}>{t('Dobara koshish karein')}</button>
          </p>
        )}
        {all && list.length === 0
          ? (
            <div className="mx-auto max-w-sm py-10 text-center">
              <h2 className="font-display text-2xl">{t('Is tarah ki cheez nahi mili')}</h2>
              <p className="mt-2 text-muted">{t('Size ya budget badal kar dekhein, ya photo dikha dein.')}</p>
              <button type="button" onClick={clear} className="btn-main mt-5">{t('Sab cheezein dikhayein')}</button>
            </div>
          )
          : <div className={waiting && filtered ? 'opacity-40 transition-opacity' : ''}><Wall cards={page} eagerCount={4} /></div>}
        {more && !failed && <div ref={end} className="py-10 text-center text-muted">{t('Aur aa rahi hain...')}</div>}
      </div>
      {searchable && filtered && all && !more && <Endless without={list.map((card) => card.id)} />}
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
        className={`chip h-11 max-w-[126px] !text-[16px] cursor-pointer appearance-none truncate pe-8 ${value ? 'border-night bg-night text-white' : 'border-ink/20 bg-white'}`}
      >
        <option value="" className="bg-white text-ink">{label}</option>
        {options.map(([key, text]) => <option key={key} value={key} className="bg-white text-ink">{text}</option>)}
      </select>
      <span aria-hidden="true" className={`pointer-events-none absolute end-3 top-1/2 size-2 -translate-y-[70%] rotate-45 border-b-2 border-r-2 ${value ? 'border-white' : 'border-ink/60'}`} />
    </span>
  );
}

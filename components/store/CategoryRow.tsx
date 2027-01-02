'use client';

import { LayoutGrid, Search, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { searchNames } from '@/lib/search';
import type { Tag } from './KindTags';
import Photo from './Photo';
import { useT } from './Lang';

const tile = 'block w-[76px] text-center';
const name = 'mt-1.5 line-clamp-2 min-h-[2.3em] text-[.74rem] font-bold leading-[1.15]';

/**
 * Every kind as a small picture with its name. See All stands still at the front and opens them all;
 * the rest run slowly by themselves until a finger takes them. The search above finds a kind by name.
 */
export default function CategoryRow({ tags, total }: { tags: Tag[]; total: number }) {
  const t = useT();
  const router = useRouter();
  const [words, setWords] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const found = words.trim() ? searchNames(tags, words) : tags;
  const whole = open || Boolean(words.trim());

  useEffect(() => {
    if (words || tags.length < 2) return;
    const timer = setInterval(() => { if (!document.hidden) setAt((now) => (now + 1) % tags.length); }, 2600);
    return () => clearInterval(timer);
  }, [words, tags.length]);

  const go = (event: React.FormEvent) => {
    event.preventDefault();
    const text = words.trim();
    if (text) router.push(found.length ? `/category/${found[0].slug}` : `/shop?q=${encodeURIComponent(text)}`);
  };
  return (
    <>
      <form role="search" onSubmit={go} className="mt-4 flex h-12 items-center rounded-full border border-ink/20 bg-white focus-within:border-mor focus-within:ring-2 focus-within:ring-mor/25 md:max-w-xl">
        <button type="submit" aria-label={t('Category search karein')} className="grid h-full w-12 shrink-0 place-items-center"><Search size={20} aria-hidden="true" /></button>
        <div className="relative h-full min-w-0 flex-1">
          <input type="search" value={words} onChange={(event) => setWords(event.target.value)} autoComplete="off" enterKeyHint="search" aria-label={t('Category ka naam likhein')} className="h-full w-full bg-transparent pe-3 text-base outline-none [&::-webkit-search-cancel-button]:hidden" />
          {!words && <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center text-muted"><span key={at} className="name-in truncate">{tags[at] ? t(tags[at].title) : ''}</span></span>}
        </div>
        {words && <button type="button" onClick={() => setWords('')} aria-label={t('Search saaf karein')} className="grid h-full w-12 shrink-0 place-items-center text-muted"><X size={19} aria-hidden="true" /></button>}
      </form>
      <div className={`-mx-2 mt-3 flex gap-1 rounded-[22px] bg-white p-2 shadow-[0_14px_34px_-22px_rgba(80,35,20,.6)] ring-1 ring-ink/10 md:mx-0 md:p-3 ${whole ? 'flex-wrap' : ''}`}>
        {!words.trim() && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${tile} shrink-0`}>
            <span className="mx-auto grid size-[68px] place-items-center rounded-[16px] bg-night text-genda">{open ? <X size={25} aria-hidden="true" /> : <LayoutGrid size={25} aria-hidden="true" />}</span>
            <span className={name}>{open ? t('Band karein') : t('See All')}</span>
          </button>
        )}
        {whole ? <>{found.map((tag) => <Kind key={tag.slug} tag={tag} />)}{open && !words.trim() && <All total={total} />}</> : <Rail tags={tags} />}
        {words.trim() && !found.length && <p className="p-3 text-[.95rem]">{t('Is naam ki category nahi mili.')} <Link href={`/shop?q=${encodeURIComponent(words.trim())}`} className="inline-flex min-h-[44px] items-center font-bold text-mor underline underline-offset-4">{t('Sab designs mein dhoondein')}</Link></p>}
      </div>
    </>
  );
}

function Kind({ tag, twin = false }: { tag: Tag; twin?: boolean }) {
  const t = useT();
  return (
  <Link href={`/category/${tag.slug}`} prefetch={false} tabIndex={twin ? -1 : undefined} aria-hidden={twin || undefined} className={`${tile} shrink-0 rounded-[16px] hover:bg-blush active:scale-[.97]`}>
    <span className="mx-auto block size-[68px] overflow-hidden rounded-[16px] bg-blush ring-1 ring-ink/10"><Photo src={tag.photo} alt="" ratio={1} className="!bg-transparent" /></span>
    <span className={name}>{t(tag.title)}</span>
  </Link>
  );
}

function All({ total }: { total: number }) {
  const t = useT();
  return <Link href="/shop" className={`${tile} shrink-0`}><span className="mx-auto grid size-[68px] place-items-center rounded-[16px] bg-mor-wash text-lg font-extrabold tabular-nums text-mor-dark">{total}</span><span className={name}>{t('Sab designs')}</span></Link>;
}

/** Runs on and on: the kinds stand in it twice, and at the end of the first set it starts again unseen. */
function Rail({ tags }: { tags: Tag[] }) {
  const t = useT();
  const row = useRef<HTMLDivElement>(null);
  const held = useRef(0);
  const [twice, setTwice] = useState(false);

  useEffect(() => {
    const node = row.current;
    if (!node) return;
    const size = new ResizeObserver(() => setTwice(tags.length * 80 > node.clientWidth));
    size.observe(node);
    return () => size.disconnect();
  }, [tags.length]);

  useEffect(() => {
    const node = row.current;
    if (!node || !twice || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, last = 0, left = Math.abs(node.scrollLeft);
    const way = getComputedStyle(node).direction === 'rtl' ? -1 : 1;
    const walk = (now: number) => {
      const step = Math.min(50, now - last) * 0.024;
      last = now;
      if (now > held.current) {
        const [first, again] = [node.children[0], node.children[tags.length]] as HTMLElement[];
        const half = Math.abs(again.offsetLeft - first.offsetLeft);
        if (Math.abs(Math.abs(node.scrollLeft) - left) > 2) left = Math.abs(node.scrollLeft);
        left += step;
        if (left >= half) left -= half;
        node.scrollLeft = left * way;
      }
      frame = requestAnimationFrame(walk);
    };
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) { last = performance.now(); left = Math.abs(node.scrollLeft); frame = requestAnimationFrame(walk); }
    });
    watch.observe(node);
    return () => { watch.disconnect(); cancelAnimationFrame(frame); };
  }, [twice, tags.length]);
  const hold = () => { held.current = performance.now() + 4000; };

  return (
    <div ref={row} data-keep="categories" role="group" aria-label={t('Categories')} onPointerDown={hold} onTouchMove={hold} onWheel={hold} onFocus={hold} className="fade-ends no-bar ps-4 flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain">
      {tags.map((tag) => <span key={tag.slug} className="shrink-0 pe-1"><Kind tag={tag} /></span>)}
      {twice && tags.map((tag) => <span key={`${tag.slug}-2`} className="shrink-0 pe-1"><Kind tag={tag} twin /></span>)}
    </div>
  );
}

'use client';

import { ChevronDown, LayoutGrid } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useBackCloses } from '@/lib/back';
import { grounds } from '@/lib/grounds';
import Photo from './Photo';
import { useT } from './Lang';

export type Tag = { slug: string; label: string; title: string; photo: string; /** Width / height of the picture. */ ratio?: number; count: number };

type Props = {
  tags: Tag[];
  /** The kind that is open; empty for everything. */
  value: string;
  /** How many designs there are in all. */
  total: number;
  /** Without it every kind leads to its own page. */
  onChange?: (slug: string) => void;
  keep: string;
  className?: string;
};

const pathOf = (slug: string) => (slug ? `/category/${slug}` : '/shop');

/** See All and every kind in one line, each with a picture of its own. See All opens the list of all kinds. */
export default function KindTags({ tags, value, total, onChange, keep, className = '' }: Props) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>('[data-on=true]');
    if (chosen && row.current) row.current.scrollTo({ left: chosen.offsetLeft - (row.current.clientWidth - chosen.offsetWidth) / 2, behavior: 'smooth' });
  }, [value]);

  const look = 'inline-flex h-[46px] shrink-0 items-center overflow-hidden rounded-[16px] text-[.9rem] font-bold';
  return (
    <div className={`relative flex min-w-0 gap-2 ${open ? 'z-40' : ''} ${className}`}>
      <button type="button" aria-label={t('See All, sab categories')} aria-expanded={open} onClick={() => setOpen(!open)} className={`${look} gap-1.5 bg-night px-3 text-genda`}>
        <LayoutGrid size={17} aria-hidden="true" /> {t('See All')} <ChevronDown size={16} aria-hidden="true" className={`-ms-0.5 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div ref={row} role="group" aria-label={t('Qism')} data-keep={keep} className="no-bar relative flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-x-contain">
        {tags.map((tag, index) => {
          const on = tag.slug === value;
          const style = `${look} pe-3.5 ${on ? 'bg-night text-white' : grounds[index % grounds.length]}`;
          const inside = <><span className="me-2.5 block size-[46px] shrink-0 bg-white/60"><Photo src={tag.photo} alt="" ratio={1} className="h-full !bg-transparent" /></span>{t(tag.label)}</>;
          return onChange
            ? <button key={tag.slug} type="button" aria-pressed={on} data-on={on} onClick={() => onChange(on ? '' : tag.slug)} className={style}>{inside}</button>
            : <Link key={tag.slug} href={pathOf(tag.slug)} aria-current={on ? 'page' : undefined} data-on={on} className={style}>{inside}</Link>;
        })}
        <span aria-hidden="true" className="w-1 shrink-0" />
      </div>
      {open && <List tags={tags} value={value} total={total} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** Every kind with its picture and how many designs it has. Back, a tap beside it or a choice closes it. */
function List({ tags, value, total, onChange, onClose }: { tags: Tag[]; value: string; total: number; onChange?: (slug: string) => void; onClose: () => void }) {
  const t = useT();
  const router = useRouter();
  const leave = useBackCloses(onClose);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  // A page of its own takes the place of the open list in the history, so back leads to the page under it.
  const go = (slug: string) => {
    if (!onChange) { leave(); router.replace(pathOf(slug)); }
    onClose();
    onChange?.(slug);
  };
  const all: Tag = { slug: '', label: 'See All', title: 'Sab design', photo: '', count: total };
  return (
    <>
      <button type="button" tabIndex={-1} aria-label={t('List band karein')} onClick={onClose} className="shade fixed inset-0 z-[-1] cursor-default bg-night-deep/50" />
      <ul ref={list} aria-label={t('Sab categories')} className="list-in absolute start-0 top-[52px] max-h-[min(62svh,560px)] w-[min(310px,calc(100vw-20px))] overflow-y-auto overscroll-contain rounded-[20px] bg-white p-1.5 shadow-[0_24px_50px_-16px_rgba(20,10,5,.6)]">
        {[all, ...tags].map((tag) => (
          <li key={tag.slug}>
            <button type="button" aria-current={tag.slug === value ? 'true' : undefined} onClick={() => go(tag.slug)} className={`flex min-h-[58px] w-full items-center gap-3 rounded-[14px] px-2 text-start font-bold ${tag.slug === value ? 'bg-mor-wash text-mor-dark' : 'hover:bg-blush'}`}>
              {tag.photo
                ? <span className="block size-[48px] shrink-0 overflow-hidden rounded-[11px]"><Photo src={tag.photo} alt="" ratio={1} eager /></span>
                : <span className="grid size-[48px] shrink-0 place-items-center rounded-[11px] bg-night text-genda"><LayoutGrid size={21} aria-hidden="true" /></span>}
              <span className="min-w-0 flex-1 leading-tight">{t(tag.title)}</span>
              <span className="shrink-0 pe-1.5 text-sm font-semibold tabular-nums text-muted">{tag.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

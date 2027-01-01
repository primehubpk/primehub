'use client';

import { LayoutGrid } from 'lucide-react';
import { useEffect, useRef } from 'react';
import Photo from './Photo';

export type Tag = { slug: string; label: string; photo: string };

const GROUNDS = ['bg-gulabi-wash', 'bg-mor-wash', 'bg-[#FBEFD9]', 'bg-[#EDE8F3]'];

/** Every kind as a tag with a picture of its own. Used on the home photo and on the photo page. */
export default function KindTags({ tags, value, onChange, small = false, keep }: { tags: Tag[]; value: string; onChange: (slug: string) => void; small?: boolean; keep: string }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>('[aria-pressed=true]');
    if (chosen && row.current) row.current.scrollTo({ left: chosen.offsetLeft - (row.current.clientWidth - chosen.offsetWidth) / 2, behavior: 'smooth' });
  }, [value]);

  const tall = small ? 'h-[42px]' : 'h-[52px]', wide = small ? 'size-[42px]' : 'size-[52px]';
  const button = `inline-flex ${tall} shrink-0 items-center overflow-hidden rounded-[16px] font-bold ${small ? 'text-[.88rem] shadow-[0_3px_10px_-4px_rgba(30,10,5,.45)]' : 'text-[.95rem]'}`;
  return (
    <div ref={row} role="group" aria-label="Qism" data-keep={keep} className="no-bar relative flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-x-contain">
      <button type="button" aria-pressed={!value} onClick={() => onChange('')} className={`${button} gap-1.5 px-3 ${value ? 'bg-white ring-1 ring-inset ring-ink/15' : 'bg-night text-genda'}`}><LayoutGrid size={17} aria-hidden="true" /> See All</button>
      {tags.map((tag, index) => (
        <button key={tag.slug} type="button" aria-pressed={tag.slug === value} onClick={() => onChange(tag.slug)} className={`${button} pr-3.5 ${tag.slug === value ? 'bg-night text-white' : GROUNDS[index % GROUNDS.length]}`}>
          <span className={`mr-2.5 block shrink-0 bg-white/60 ${wide}`}><Photo src={tag.photo} alt="" ratio={1} className="h-full !bg-transparent" /></span>{tag.label}
        </button>
      ))}
      <span aria-hidden="true" className="w-1 shrink-0" />
    </div>
  );
}

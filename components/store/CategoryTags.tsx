import { LayoutGrid } from 'lucide-react';
import Link from 'next/link';
import { grounds } from '@/lib/grounds';
import type { Tag } from './KindTags';
import Photo from './Photo';

/** See All and every kind in one line, each with its picture; a tap shows all of it. */
export default function CategoryTags({ tags, current = '', className = '' }: { tags: Tag[]; current?: string; className?: string }) {
  // The open one stands right after See All, so it is always in view.
  const list = [...tags].sort((a, b) => Number(b.slug === current) - Number(a.slug === current));
  const tag = 'inline-flex h-[46px] shrink-0 items-center overflow-hidden rounded-[16px] text-[.9rem] font-bold';
  return (
    <nav aria-label="Qism" data-keep="kinds" className={`no-bar flex gap-2 overflow-x-auto px-3 md:mx-auto md:max-w-store md:flex-wrap md:justify-center md:px-8 ${className}`}>
      <Link href="/shop" aria-current={current === 'all' ? 'page' : undefined} className={`${tag} gap-1.5 px-3.5 ${current === 'all' ? 'bg-night text-genda' : 'bg-white ring-1 ring-inset ring-ink/15'}`}><LayoutGrid size={17} aria-hidden="true" /> See All</Link>
      {list.map((item) => (
        <Link key={item.slug} href={`/category/${item.slug}`} aria-current={item.slug === current ? 'page' : undefined} className={`${tag} pr-3.5 ${item.slug === current ? 'bg-night text-white' : grounds[tags.indexOf(item) % grounds.length]}`}>
          <span className="mr-2.5 block size-[46px] shrink-0 bg-white/60"><Photo src={item.photo} alt="" ratio={1} className="h-full !bg-transparent" /></span>{item.label}
        </Link>
      ))}
    </nav>
  );
}

import Link from 'next/link';
import { mainCategories, shortName } from '@/lib/pick';
import type { Category } from '@/lib/types';

/** See All and every kind in one line; a tap shows all of it. */
export default function CategoryTags({ categories, current = '', className = '' }: { categories: Category[]; current?: string; className?: string }) {
  const tags = [{ href: '/shop', label: 'See All', on: current === 'all' }, ...mainCategories(categories).map((item) => ({ href: `/category/${item.slug}`, label: shortName(item), on: item.slug === current }))];
  // The open one stands right after See All, so it is always in view.
  tags.sort((a, b) => Number(b.href === '/shop') - Number(a.href === '/shop') || Number(b.on) - Number(a.on));
  return (
    <nav aria-label="Qism" className={`no-bar flex gap-2 overflow-x-auto px-4 md:mx-auto md:max-w-store md:flex-wrap md:justify-center md:px-8 ${className}`}>
      {tags.map((tag) => (
        <Link key={tag.href} href={tag.href} aria-current={tag.on ? 'page' : undefined} className={`chip shrink-0 ${tag.on ? 'border-ink bg-ink text-white' : 'border-ink/15 bg-white hover:border-ink'}`}>{tag.label}</Link>
      ))}
    </nav>
  );
}

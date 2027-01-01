'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import Framed from './Framed';
import type { Tag } from './KindTags';

/** Every kind as a large picture with its name. The row walks slowly by itself until a finger takes it. */
export default function CategoryRow({ tags }: { tags: Tag[] }) {
  const row = useRef<HTMLUListElement>(null);
  const held = useRef(0);

  useEffect(() => {
    const node = row.current;
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0, last = 0, way = 1, left = node.scrollLeft, seen = false;
    const walk = (now: number) => {
      const step = Math.min(50, now - last) * 0.022;
      last = now;
      if (now > held.current) {
        const end = node.scrollWidth - node.clientWidth;
        if (Math.abs(node.scrollLeft - left) > 2) left = node.scrollLeft;
        left += step * way;
        if (left >= end || left <= 0) { way = left >= end ? -1 : 1; held.current = now + 1600; }
        node.scrollLeft = left;
      }
      if (seen) frame = requestAnimationFrame(walk);
    };
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      seen = entry.isIntersecting;
      if (seen) { last = performance.now(); held.current = Math.max(held.current, last + 1200); left = node.scrollLeft; frame = requestAnimationFrame(walk); }
    });
    watch.observe(node);
    return () => { seen = false; watch.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  const hold = () => { held.current = performance.now() + 5000; };

  return (
    <ul ref={row} data-keep="categories" onPointerDown={hold} onTouchMove={hold} onWheel={hold} onFocus={hold} className="no-bar -mx-4 mt-5 flex gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:gap-5 md:px-0">
      {tags.map((tag) => (
        <li key={tag.slug} className="w-[37vw] max-w-[190px] shrink-0">
          <Link href={`/category/${tag.slug}`} className="group block text-center">
            <span className="block overflow-hidden rounded-[22px] shadow-[0_12px_26px_-16px_rgba(80,35,20,.6)] ring-1 ring-ink/10 transition-transform group-active:scale-[.98]"><Framed src={tag.photo} alt="" ratio={tag.ratio ?? 1} frame={0.9} /></span>
            <span className="mt-2.5 block text-[.98rem] font-bold leading-tight">{tag.title}</span>
            <span className="mt-0.5 block text-[.84rem] font-semibold text-muted">{tag.count} design</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

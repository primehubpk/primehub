'use client';

import { useNumbers } from '@/lib/adminNumbers';

/** The design's number on its photo. Only the signed-in owner sees it. */
export default function DesignNo({ id, className = 'start-2 top-2' }: { id: string; className?: string }) {
  const no = useNumbers((state) => state.numbers?.[id]);
  if (!no) return null;
  return <span className={`pointer-events-none absolute z-10 rounded-lg bg-night px-2 py-1 text-[.8rem] font-extrabold leading-none tabular-nums text-genda shadow-lg ${className}`}>PH-{no}</span>;
}

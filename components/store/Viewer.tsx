'use client';

import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useBackCloses } from '@/lib/back';
import type { Photo as Shot } from '@/lib/types';
import Photo from './Photo';
import { useT } from './Lang';

const STEPS = [1, 1.8, 2.8];

/** A photo over the whole screen. A tap magnifies the spot that was tapped; a finger then moves the photo about. */
export default function Viewer({ title, photos, start = 0, onClose }: { title: string; photos: Shot[]; start?: number; onClose: () => void }) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(start);
  const [level, setLevel] = useState(0);
  const focus = useRef({ x: 0.5, y: 0.5 });
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useBackCloses(() => close.current());
  useEffect(() => {
    const node = dialog.current;
    node?.showModal();
    const root = document.documentElement, before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; node?.close(); };
  }, []);

  // After growing, the tapped spot stands in the middle.
  useLayoutEffect(() => {
    const node = pane.current;
    if (!node) return;
    node.scrollLeft = focus.current.x * node.scrollWidth - node.clientWidth / 2;
    node.scrollTop = focus.current.y * node.scrollHeight - node.clientHeight / 2;
  }, [level, at]);

  const step = (by: number) => { focus.current = { x: 0.5, y: 0.5 }; setLevel(0); setAt((at + by + photos.length) % photos.length); };
  const zoom = (to: number) => setLevel(Math.max(0, Math.min(STEPS.length - 1, to)));
  const tap = (event: React.MouseEvent) => {
    const node = pane.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    focus.current = { x: (node.scrollLeft + event.clientX - box.left) / node.scrollWidth, y: (node.scrollTop + event.clientY - box.top) / node.scrollHeight };
    zoom(level === STEPS.length - 1 ? 0 : level + 1);
  };
  const shot = photos[at] ?? photos[0];
  const button = 'grid size-12 place-items-center rounded-full border border-ink/15 bg-white text-ink disabled:opacity-30';
  return (
    <dialog ref={dialog} dir="ltr" aria-label={`${t.title(title)}, photo`} onCancel={(event) => { event.preventDefault(); close.current(); }} className="shade fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-page p-0 text-ink">
      <div ref={pane} onClick={tap} className={`no-bar h-full w-full overflow-auto overscroll-contain ${level === STEPS.length - 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}>
        <div className="fit" style={{ width: `${STEPS[level] * 100}%`, height: `${STEPS[level] * 100}%` }}>
          <Photo full src={shot.url} alt={t.title(title)} ratio={shot.ratio} eager className="!bg-transparent" />
        </div>
      </div>
      <button type="button" onClick={onClose} aria-label={t('Band karein')} className={`${button} absolute right-3 top-3`}><X size={22} aria-hidden="true" /></button>
      <div className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--safe-b)+16px)] flex items-center justify-center gap-2 [&>*]:pointer-events-auto">
        {photos.length > 1 && <button type="button" onClick={() => step(-1)} aria-label={t('Pichli photo')} className={button}><ChevronLeft size={22} aria-hidden="true" /></button>}
        <button type="button" onClick={() => { focus.current = { x: 0.5, y: 0.5 }; zoom(level - 1); }} disabled={level === 0} aria-label={t('Chhota karein')} className={button}><Minus size={20} aria-hidden="true" /></button>
        <button type="button" onClick={() => { focus.current = { x: 0.5, y: 0.5 }; zoom(level + 1); }} disabled={level === STEPS.length - 1} aria-label={t('Aur bara karein')} className={button}><Plus size={20} aria-hidden="true" /></button>
        {photos.length > 1 && <button type="button" onClick={() => step(1)} aria-label={t('Agli photo')} className={button}><ChevronRight size={22} aria-hidden="true" /></button>}
      </div>
    </dialog>
  );
}

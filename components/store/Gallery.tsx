'use client';

import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Photo as Shot } from '@/lib/types';
import DesignNo from './DesignNo';
import Framed from './Framed';
import Photo from './Photo';
import Viewer from './Viewer';
import { useT } from './Lang';

type Props = {
  id: string;
  title: string;
  photos: Shot[];
  at: number;
  onAt: (index: number) => void;
  /** Past the last or first photo: on to the next or previous design. */
  onPast?: (by: 1 | -1) => void;
  /** Width / height of the frame. Photos of another shape stand in it whole. */
  frame: number;
  className?: string;
  eager?: boolean;
};

/** The large photo of a design: swipe, arrows and zoom. */
export default function Gallery({ id, title, photos, at, onAt, onPast, frame, className = '', eager = true }: Props) {
  const t = useT();
  const [viewing, setViewing] = useState(false);
  const strip = useRef<HTMLUListElement>(null);
  const swipe = useRef({ x: 0, y: 0, at: 0 });

  // A size or a small picture can ask for another photo.
  useEffect(() => {
    const list = strip.current;
    if (list && Math.round(list.scrollLeft / list.clientWidth) !== at) list.scrollTo({ left: list.clientWidth * at, behavior: 'smooth' });
  }, [at]);

  const step = (by: 1 | -1) => { if (at + by >= 0 && at + by < photos.length) onAt(at + by); else onPast?.(by); };
  const settle = useRef(0);
  const onScroll = (event: React.UIEvent<HTMLUListElement>) => {
    const list = event.currentTarget;
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => onAt(Math.round(list.scrollLeft / Math.max(1, list.clientWidth))), 90);
  };
  const onTouchEnd = (event: React.TouchEvent) => {
    const dx = event.changedTouches[0].clientX - swipe.current.x, dy = event.changedTouches[0].clientY - swipe.current.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const by = dx < 0 ? 1 : -1;
    if (swipe.current.at + by < 0 || swipe.current.at + by >= photos.length) onPast?.(by);
  };

  const arrow = 'absolute top-1/2 z-10 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-[0_4px_16px_-4px_rgba(40,20,15,.4)] hover:bg-white md:size-12';
  return (
    <div dir="ltr" className={`relative overflow-hidden ${className}`}>
      <ul
        ref={strip}
        aria-label={t('Photos')}
        className="no-bar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
        onScroll={onScroll}
        onTouchStart={(event) => { swipe.current = { x: event.touches[0].clientX, y: event.touches[0].clientY, at }; }}
        onTouchEnd={onTouchEnd}
      >
        {photos.map((item, index) => (
          <li key={item.url} className="w-full shrink-0 cursor-zoom-in snap-center" onClick={() => setViewing(true)}>
            <Framed src={item.url} alt={index ? `${t.title(title)}, ${index + 1}` : t.title(title)} ratio={item.ratio} frame={frame} eager={eager && index === 0} className="max-md:max-h-[48svh]" />
          </li>
        ))}
      </ul>
      {(at > 0 || onPast) && <button type="button" onClick={() => step(-1)} aria-label={at > 0 ? t('Pichli photo') : t('Pichla design')} className={`${arrow} left-2.5`}><ChevronLeft size={24} aria-hidden="true" /></button>}
      {(at < photos.length - 1 || onPast) && <button type="button" onClick={() => step(1)} aria-label={at < photos.length - 1 ? t('Agli photo') : t('Agla design')} className={`${arrow} right-2.5`}><ChevronRight size={24} aria-hidden="true" /></button>}
      <button type="button" onClick={() => setViewing(true)} className="absolute bottom-3 left-3 inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/90 px-3.5 text-sm font-semibold shadow-[0_4px_16px_-6px_rgba(40,20,15,.4)]"><ZoomIn size={17} aria-hidden="true" />{t('Zoom')}</button>
      {photos.length > 1 && <p className="absolute bottom-3 right-3 rounded-full bg-ink/75 px-3 py-1 text-xs font-semibold tabular-nums text-white">{at + 1} / {photos.length}</p>}
      <DesignNo id={id} className="left-3 top-3" />
      {viewing && <Viewer title={title} photos={photos} start={at} onClose={() => setViewing(false)} />}
    </div>
  );
}

/** The small pictures under the large one: this design's own photos, then others like it. */
export function Thumbs({ photos, at, onAt, children }: { photos: Shot[]; at: number; onAt: (index: number) => void; children?: React.ReactNode }) {
  const t = useT();
  return (
    <ul className="no-bar -mx-4 flex items-start gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" aria-label={t('Is ki photos aur isi tarah ke design')}>
      {photos.length > 1 && photos.map((item, index) => (
        <li key={item.url} className="shrink-0">
          <button type="button" onClick={() => onAt(index)} aria-label={t('Photo {0}', index + 1)} aria-current={index === at} className={`${thumb} ${index === at ? 'border-mor' : 'border-transparent'}`}><Photo src={item.url} alt="" ratio={1} /></button>
        </li>
      ))}
      {photos.length > 1 && Boolean(children) && <li aria-hidden="true" className="mx-1 h-[68px] w-px shrink-0 bg-line" />}
      {children}
    </ul>
  );
}
export const thumb = 'block w-[68px] overflow-hidden rounded-xl border-2 bg-white';

'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import OptionPicker from '@/components/store/OptionPicker';
import Photo from '@/components/store/Photo';
import Price from '@/components/store/Price';
import { productPath } from '@/components/store/ProductCard';
import { firstOption } from '@/lib/options';
import type { Card, Option } from '@/lib/types';
import { addToCart } from '@/lib/ui';
import { createGlass, type Glass } from './glass';

export type StandGroup = { slug: string; label: string; cards: Card[] };

const TURN = Math.PI * 2;
const START_TILT = 0.2;
const MAX_TILT = 1.25;

/**
 * The turning stand. Photos go round one behind the other; a finger turns them left and right
 * and tips the stand up and down. A tapped photo comes to the front. Photos always face the
 * customer and keep their full shape.
 */
export default function Stand({ groups }: { groups: StandGroup[] }) {
  const [groupIndex, setGroupIndex] = useState(0);
  const group = groups[groupIndex];
  return (
    <section aria-label="Choori stand" className="on-plum relative overflow-hidden bg-plum text-white">
      <div className="wrap pt-3 md:pt-5">
        <div role="tablist" aria-label="Kis qism ki choori" className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {groups.map((item, index) => (
            <button
              key={item.slug}
              type="button"
              role="tab"
              aria-selected={index === groupIndex}
              onClick={() => setGroupIndex(index)}
              className={`chip shrink-0 ${index === groupIndex ? 'border-white bg-white text-plum' : 'border-white/30 text-white hover:border-white/70'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <Ring key={group.slug} group={group} />
    </section>
  );
}

function Ring({ group }: { group: StandGroup }) {
  const { cards } = group;
  const count = cards.length;
  const step = TURN / count;
  const stage = useRef<HTMLDivElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const [front, setFront] = useState(0);
  const [touched, setTouched] = useState(false);
  const card = cards[front];

  /** Live numbers of the turning stand; kept outside React so a turn never re-renders. */
  const motion = useRef({ yaw: 0, tilt: START_TILT, scroll: 0, speed: 0, target: null as number | null, drag: false, idle: true, frame: 0 });
  const wake = useRef<() => void>(() => undefined);

  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const m = motion.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A fresh canvas every time: a browser never gives a used one a second WebGL start.
    const board = document.createElement('canvas');
    board.setAttribute('aria-hidden', 'true');
    board.className = 'pointer-events-none absolute inset-0 z-[60] h-full w-full';
    box.prepend(board);
    let glass: Glass | null = createGlass(board);
    if (!glass) board.remove();
    let width = box.clientWidth;
    let height = box.clientHeight;
    let visible = true;
    let last = 0;
    let shown = 0;

    const paint = () => {
      const radius = Math.min(width * 0.43, 400);
      // Area stays equal for square and tall photos, inside the height of the stage.
      const base = Math.min(width * 0.58, height * 0.64, 340);
      const tilt = Math.min(MAX_TILT, m.tilt + m.scroll);
      const sin = Math.sin(tilt);
      const cos = Math.cos(tilt);
      const tip = Math.min(1, Math.abs(Math.sin(tilt - START_TILT)) * 1.25);
      items.current.forEach((item, index) => {
        if (!item) return;
        const angle = index * step + m.yaw;
        const x = Math.sin(angle) * radius;
        const depth = Math.cos(angle);
        const y = depth * sin * radius * 0.6;
        // The front photo stays large enough to judge, however far the stand is tipped.
        const near = (depth * (0.5 + 0.5 * cos) + 1) / 2;
        const scale = 0.3 + 0.7 * Math.pow(near, 4);
        const ratio = Number(item.dataset.ratio) || 1;
        const tall = Math.min(1, (height * 0.74) / (base / Math.sqrt(ratio)), (width * 0.74) / (base * Math.sqrt(ratio)));
        const w = base * Math.sqrt(ratio) * tall;
        const h = (base / Math.sqrt(ratio)) * tall;
        item.style.width = `${w}px`;
        item.style.height = `${h}px`;
        item.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2 - height * 0.11 * (1 - tip)}px, 0) scale(${scale})`;
        item.style.zIndex = String(10 + Math.round(near * 100));
        item.style.filter = `brightness(${0.42 + 0.58 * near})`;
      });
      glass?.draw(m.yaw, tilt);
      const now = ((Math.round(-m.yaw / step) % count) + count) % count;
      if (now !== shown) { shown = now; setFront(now); }
    };

    const tick = (time: number) => {
      const delta = Math.min(50, time - (last || time)) / 16.7;
      last = time;
      let moving = m.drag;
      if (!m.drag) {
        if (m.target !== null) {
          const gap = m.target - m.yaw;
          m.yaw += gap * Math.min(1, 0.13 * delta);
          if (Math.abs(gap) < 0.0015) { m.yaw = m.target; m.target = null; } else moving = true;
        } else if (Math.abs(m.speed) > 0.004) {
          m.yaw += m.speed * delta;
          m.speed *= Math.pow(0.94, delta);
          moving = true;
          // Always come to rest with one photo in front.
          if (Math.abs(m.speed) <= 0.012) { m.target = Math.round((m.yaw + m.speed * 8) / step) * step; m.speed = 0; }
        } else if (m.idle && !calm) {
          // Sways a little to show that it turns, without changing the photo in front.
          m.yaw = Math.sin(time / 1500) * 0.14;
          m.tilt = START_TILT + Math.sin(time / 2300) * 0.07;
          moving = true;
        }
      }
      paint();
      m.frame = moving && visible ? requestAnimationFrame(tick) : 0;
      if (!m.frame) last = 0;
    };
    wake.current = () => { if (!m.frame && visible) m.frame = requestAnimationFrame(tick); };

    const resize = new ResizeObserver(() => { width = box.clientWidth; height = box.clientHeight; glass?.resize(); paint(); });
    resize.observe(box);
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake.current(); });
    watch.observe(box);
    // A straight up or down swipe scrolls the page as everywhere else, and tips the stand with it.
    const onScroll = () => { m.scroll = Math.min(1, Math.max(0, window.scrollY / Math.max(1, height))) * 0.8; if (visible && !m.frame) paint(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    const lost = () => { glass = null; board.remove(); };
    board.addEventListener('webglcontextlost', lost);
    paint();
    wake.current();
    return () => { cancelAnimationFrame(m.frame); m.frame = 0; resize.disconnect(); watch.disconnect(); window.removeEventListener('scroll', onScroll); board.removeEventListener('webglcontextlost', lost); board.remove(); glass?.destroy(); };
  }, [count, step]);

  const settle = useCallback(() => {
    motion.current.idle = false;
    setTouched(true);
  }, []);

  /** Turns the short way round until this photo is in front. */
  const bringToFront = useCallback((index: number) => {
    settle();
    const m = motion.current;
    const wanted = -index * step;
    m.speed = 0;
    m.target = wanted + Math.round((m.yaw - wanted) / TURN) * TURN;
    wake.current();
  }, [settle, step]);

  const nudge = (by: number) => {
    settle();
    const m = motion.current;
    m.speed = 0;
    m.target = Math.round((m.target ?? m.yaw) / step) * step - by * step;
    wake.current();
  };

  // One finger: sideways turns, up and down tips. A tap is a press that hardly moved.
  const press = useRef({ id: -1, x: 0, y: 0, moved: 0, time: 0 });
  const onDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: 0, time: event.timeStamp };
  };
  const onMove = (event: React.PointerEvent) => {
    const p = press.current;
    if (p.id !== event.pointerId) return;
    const dx = event.clientX - p.x;
    const dy = event.clientY - p.y;
    p.moved += Math.abs(dx) + Math.abs(dy);
    if (p.moved < 6) return;
    const m = motion.current;
    if (!m.drag) { m.drag = true; m.target = null; settle(); stage.current?.setPointerCapture(event.pointerId); }
    const width = stage.current?.clientWidth || 360;
    const turn = (dx / width) * 3.1;
    m.yaw += turn;
    m.tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, m.tilt + dy * 0.0062));
    const elapsed = Math.max(8, event.timeStamp - p.time);
    m.speed = m.speed * 0.4 + ((turn / elapsed) * 16.7) * 0.6;
    p.x = event.clientX; p.y = event.clientY; p.time = event.timeStamp;
    wake.current();
  };
  const onUp = (event: React.PointerEvent) => {
    const p = press.current;
    if (p.id !== event.pointerId) return;
    p.id = -1;
    const m = motion.current;
    if (!m.drag) return;
    m.drag = false;
    if (event.timeStamp - p.time > 90 || Math.abs(m.speed) <= 0.012) { m.target = Math.round(m.yaw / step) * step; m.speed = 0; }
    wake.current();
  };

  return (
    <div className="md:mx-auto md:grid md:max-w-store md:grid-cols-[minmax(0,1.55fr)_minmax(320px,1fr)] md:items-center md:gap-6 md:px-8">
      <div
        ref={stage}
        className="stand relative h-[min(92vw,360px)] min-h-[300px] md:h-[540px]"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {cards.map((item, index) => (
          <button
            key={item.id}
            ref={(node) => { items.current[index] = node; }}
            type="button"
            data-ratio={item.ratio}
            tabIndex={-1}
            aria-hidden="true"
            className="stand-item overflow-hidden rounded-lg bg-white shadow-[0_18px_40px_-12px_rgba(0,0,0,.65)]"
            onClick={() => { if (press.current.moved < 6) bringToFront(index); }}
          >
            <Photo src={item.photo} alt="" ratio={item.ratio} eager={index < 2 || index === count - 1} />
          </button>
        ))}
        <p aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-2 z-[130] text-center text-sm font-semibold text-white/80 transition-opacity duration-500 ${touched ? 'opacity-0' : ''}`}>Ungli se har taraf ghumayein</p>
      </div>
      <Details key={card.id} card={card} onNudge={nudge} position={`${front + 1} / ${count}`} />
    </div>
  );
}

function Details({ card, onNudge, position }: { card: Card; onNudge: (by: number) => void; position: string }) {
  const [option, setOption] = useState<Option | null>(() => firstOption(card.options));
  const [missing, setMissing] = useState(false);
  const mustPick = useMemo(() => card.options.length > 1, [card]);
  return (
    <div className="relative z-[70] px-4 pb-6 pt-3 md:rounded-2xl md:bg-plum-deep/60 md:p-7">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1" aria-live="polite">
          <h2 className="line-clamp-2 min-h-[2.6em] text-[1rem] font-medium leading-[1.3] text-white/90 md:min-h-0 md:font-display md:text-2xl md:text-white">
            <Link href={productPath(card.id)} prefetch={false} className="hover:underline">{card.title}</Link>
          </h2>
          <div className="mt-1.5"><Price price={option?.price ?? card.price} was={card.was} size="lg" dark /></div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onNudge(-1)} aria-label="Pichli choori" className="grid size-11 place-items-center rounded-full border border-white/30 hover:bg-white/10"><ChevronLeft size={22} aria-hidden="true" /></button>
          <span className="sr-only">{position}</span>
          <button type="button" onClick={() => onNudge(1)} aria-label="Agli choori" className="grid size-11 place-items-center rounded-full border border-white/30 hover:bg-white/10"><ChevronRight size={22} aria-hidden="true" /></button>
        </div>
      </div>
      {mustPick && <div className="mt-3"><OptionPicker options={card.options} value={option} missing={missing} dark onChange={(next) => { setOption(next); setMissing(false); }} /></div>}
      <button type="button" onClick={() => (mustPick && !option ? setMissing(true) : addToCart(card, option))} className="btn-rani mt-3 w-full">
        <ShoppingBag size={20} aria-hidden="true" /> Add to Cart
      </button>
    </div>
  );
}

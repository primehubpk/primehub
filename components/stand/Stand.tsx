'use client';

import Link from 'next/link';
import { ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import OptionPicker from '@/components/store/OptionPicker';
import Photo from '@/components/store/Photo';
import Price from '@/components/store/Price';
import { productPath } from '@/components/store/ProductCard';
import { useChosen } from '@/components/store/useChosen';
import type { Card } from '@/lib/types';
import { addToCart } from '@/lib/ui';
import Urdu from '@/components/Urdu';
import { createGlass, type Glass } from './glass';

export type StandGroup = { slug: string; label: string; cards: Card[] };

const TURN = Math.PI * 2;
const START_TILT = 1.02;
const MAX_TILT = 1.45;
/** Flatter than this and the photos behind would hide behind the front one. */
const MIN_TILT = 0.8;

/**
 * The turning stand. Small photos wait round a hoop of glass bangles; a finger turns them left
 * and right and tips the hoop up and down. The one in front is large, a tapped one comes to the
 * front. At rest every photo shows whole: none is cut by the screen or hidden by another.
 */
export default function Stand({ groups }: { groups: StandGroup[] }) {
  const [groupIndex, setGroupIndex] = useState(0);
  const group = groups[groupIndex];
  if (!group) return null;
  return (
    <section aria-label="Choori stand" className="on-plum relative isolate overflow-hidden bg-plum text-white">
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
  const motion = useRef({ yaw: 0, tilt: START_TILT, speed: 0, target: null as number | null, drag: false, idle: true, since: 0, frame: 0 });
  const wake = useRef<() => void>(() => undefined);

  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    const m = motion.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // A fresh canvas every time: a browser never gives a used one a second WebGL start.
    const board = document.createElement('canvas');
    board.setAttribute('aria-hidden', 'true');
    board.className = 'pointer-events-none absolute inset-0 h-full w-full';
    box.prepend(board);
    let glass: Glass | null = createGlass(board);
    if (!glass) board.remove();
    let width = box.clientWidth;
    let height = box.clientHeight;
    let visible = true;
    let last = 0;
    let shown = 0;

    const paint = () => {
      // Drawn for a stage of 360 x 372; everything grows with the space there is.
      const unit = Math.min(width / 360, height / 372);
      // A wide screen has room for bigger photos on the sides.
      const wide = 1 + 0.3 * Math.max(0, Math.min(1, width / (360 * unit) - 1.1) / 0.4);
      const reachX = Math.min(width / 2 - 34 * unit * wide, 210 * unit);
      const tip = Math.sin(m.tilt) / Math.sin(START_TILT);
      const reachY = 112 * unit * tip;
      const centerY = height / 2 - 46 * unit * tip;
      items.current.forEach((item, index) => {
        if (!item) return;
        // 0 in front, 1 right at the back; the sign tells the side.
        const turned = ((((index * step + m.yaw) / Math.PI + 1) % 2) + 2) % 2 - 1;
        const away = Math.abs(turned);
        // The front photo gets half the hoop to itself, the others share the rest evenly.
        const angle = Math.sign(turned) * Math.PI * (0.36 * (1 - Math.exp(-12 * away)) + 0.64 * away);
        const big = Math.exp(-((away / 0.1) ** 2));
        const size = (45 * wide + 10 * (1 - away) + (208 - 45 * wide) * big) * unit;
        const ratio = Number(item.dataset.ratio) || 1;
        const fit = Math.min(1, 1.14 * Math.sqrt(ratio), 1.3 / Math.sqrt(ratio));
        const w = size * Math.sqrt(ratio) * fit;
        const h = (size / Math.sqrt(ratio)) * fit;
        const room = width / 2 - 6 - w / 2;
        const x = Math.max(-room, Math.min(room, Math.sin(angle) * reachX));
        const tall = height / 2 - 4 - h / 2;
        const y = Math.max(-tall, Math.min(tall, centerY - height / 2 + Math.cos(angle) * reachY));
        // Laid out at full size and shrunk, so a photo stays sharp when it comes forward.
        const scale = size / (218 * unit);
        item.style.width = `${w / scale}px`;
        item.style.height = `${h / scale}px`;
        item.style.transform = `translate3d(${x - w / scale / 2}px, ${y - h / scale / 2}px, 0) scale(${scale})`;
        item.style.zIndex = String(100 - Math.round(away * 90));
        item.style.filter = `brightness(${0.78 + 0.22 * big})`;
      });
      glass?.draw({ yaw: m.yaw * 0.6, pitch: m.tilt, radius: Math.min(100 * unit, reachX - 30 * unit), centerY });
      const now = ((Math.round(-m.yaw / step) % count) + count) % count;
      if (now !== shown) { shown = now; setFront(now); }
    };

    const tick = (time: number) => {
      const delta = Math.min(50, time - (last || time)) / 16.7;
      last = time;
      let moving = m.drag;
      if (!m.drag) {
        const level = Math.sign(m.tilt || 1) * Math.max(MIN_TILT, Math.abs(m.tilt));
        if (Math.abs(level - m.tilt) > 0.002) { m.tilt += (level - m.tilt) * Math.min(1, 0.12 * delta); moving = true; }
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
          // One short swing to show that it turns, then it rests with the photo in the middle.
          if (!m.since) m.since = time;
          const age = (time - m.since) / 1000;
          moving = age < 5;
          m.idle = moving;
          m.yaw = moving ? Math.sin(age * 2.4) * 0.05 * Math.exp(-age / 1.4) : 0;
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
    const lost = () => { glass = null; board.remove(); };
    board.addEventListener('webglcontextlost', lost);
    paint();
    wake.current();
    return () => { cancelAnimationFrame(m.frame); m.frame = 0; resize.disconnect(); watch.disconnect(); board.removeEventListener('webglcontextlost', lost); board.remove(); glass?.destroy(); };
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
    m.tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, m.tilt + dy * 0.009));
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
        className="stand relative h-[min(103vw,400px,100dvh-392px)] min-h-[280px] md:h-[560px]"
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
            className="stand-item overflow-hidden rounded-lg bg-white shadow-[0_14px_34px_-10px_rgba(0,0,0,.6)]"
            onClick={() => { if (press.current.moved < 6) bringToFront(index); }}
          >
            <Photo src={item.photo} alt="" ratio={item.ratio} eager />
          </button>
        ))}
        <p aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-[25%] z-[95] text-center text-sm font-semibold text-white/85 transition-opacity duration-500 ${touched ? 'opacity-0' : ''}`}>Ungli se ghumayein</p>
      </div>
      <div>
        <Urdu word="khanak" label="Choorion ki khanak" className="mb-6 hidden h-20 text-gold md:block" />
        <Details key={card.id} card={card} onNudge={nudge} position={`${front + 1} / ${count}`} />
      </div>
    </div>
  );
}

function Details({ card, onNudge, position }: { card: Card; onNudge: (by: number) => void; position: string }) {
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const mustPick = useMemo(() => card.options.length > 1, [card]);
  return (
    <div className="relative z-[70] px-4 pb-5 pt-3 md:rounded-2xl md:bg-plum-deep/60 md:p-7">
      <h2 aria-live="polite" className="line-clamp-1 text-[1rem] font-medium leading-snug text-white/90 md:line-clamp-2 md:font-display md:text-2xl md:text-white">
        <Link href={productPath(card.id)} prefetch={false} className="hover:underline">{card.title}</Link>
      </h2>
      <div className="mt-1 flex items-center gap-3">
        <div className="min-w-0 flex-1"><Price price={option?.price ?? card.price} was={card.was} size="lg" dark /></div>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => onNudge(-1)} aria-label="Pichli choori" className="grid size-11 place-items-center rounded-full border border-white/30 hover:bg-white/10"><ChevronLeft size={22} aria-hidden="true" /></button>
          <span className="sr-only">{position}</span>
          <button type="button" onClick={() => onNudge(1)} aria-label="Agli choori" className="grid size-11 place-items-center rounded-full border border-white/30 hover:bg-white/10"><ChevronRight size={22} aria-hidden="true" /></button>
        </div>
      </div>
      {mustPick && <div className="mt-2.5"><OptionPicker options={card.options} value={option} missing={missing} dark onChange={(next) => { setOption(next); setMissing(false); }} /></div>}
      <button type="button" onClick={() => (mustPick && !option ? setMissing(true) : addToCart(card, option))} className="btn-rani mt-3 w-full">
        <ShoppingBag size={20} aria-hidden="true" /> Add to Cart
      </button>
    </div>
  );
}

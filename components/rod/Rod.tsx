'use client';

import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, LayoutGrid, Maximize2, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import OptionPicker from '@/components/store/OptionPicker';
import Photo from '@/components/store/Photo';
import Price from '@/components/store/Price';
import { productPath } from '@/components/store/ProductCard';
import { useChosen } from '@/components/store/useChosen';
import Viewer from '@/components/store/Viewer';
import { loadCards } from '@/lib/catalogClient';
import { rodOf, type RodItem, type RodShape } from '@/lib/rod';
import { rupees } from '@/lib/text';
import { addToCart } from '@/lib/ui';
import { CORD, createScene, drop, type Pose, type Scene } from './scene';
import { useT } from '@/components/store/Lang';

const ROD_Y = 22;
const MAX_LENS = 3;
const ease = (t: number) => t * t * (3 - 2 * t);
const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value));
const wrap = (index: number, count: number) => ((index % count) + count) % count;

const frontYaw = ({ shape }: RodItem) => (!shape ? 0 : shape.hang === 'roll' ? -0.2 : shape.ratio < 0.8 ? -0.62 : -0.3);
const sideYaw = ({ shape }: RodItem) => (!shape ? 0.95 : shape.hang === 'roll' ? 0.5 : shape.ratio < 0.8 ? -0.12 : -1.2);

/** Width on the screen. `size` is the ring's diameter, or the height of a photo. */
function wideness({ shape, card }: RodItem, size: number, yaw: number) {
  if (!shape) return Math.abs(Math.cos(yaw)) * size * card.ratio;
  if (shape.hang === 'roll') return size;
  return Math.abs(Math.sin(yaw)) * size + Math.abs(Math.cos(yaw)) * size * shape.ratio * Math.max(1, shape.tail?.width ?? 1);
}
const height = (item: RodItem, size: number) => (item.shape ? drop(item.shape, size) : CORD + size);

/** The largest size at which the whole piece, tassel included, fits this much room. */
function fit(item: RodItem, wide: number, tall: number) {
  let size = tall;
  for (let k = 0; k < 6; k += 1) size *= Math.min(1, tall / height(item, size), wide / wideness(item, size, frontYaw(item)));
  return size;
}

type Tag = { slug: string; label: string; count: number };
type Props = { items: Array<RodItem & { shape: RodShape }>; tags: Tag[] };

/**
 * The shop's rod. A finger slides what hangs on it; the one in the middle turns to the front. A tap
 * on a kind hangs everything of that kind. A tap on a piece brings it close with its price tag,
 * sizes and cart button: there the finger turns it round and the magnifier shows its work.
 * At rest nothing is cut: every size is worked out from the room there is.
 */
export default function Rod({ items: turning, tags }: Props) {
  const t = useT();
  const [tag, setTag] = useState('khaas');
  const [hung, setHung] = useState<RodItem[]>(turning);
  const [state, setState] = useState<'ready' | 'loading' | 'failed'>('ready');
  const row = useRef<HTMLDivElement>(null);

  const choose = async (slug: string) => {
    setTag(slug);
    row.current?.querySelector(`[data-tag="${slug}"]`)?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    if (slug === 'khaas') { setHung(turning); setState('ready'); return; }
    setState('loading');
    try {
      setHung(rodOf(await loadCards(), turning, slug));
      setState('ready');
    } catch { setState('failed'); }
  };

  const open = tags.find((item) => item.slug === tag);
  const chips = [{ slug: 'khaas', label: 'Khaas' }, { slug: 'all', label: 'See All' }, ...tags];
  return (
    <section aria-label={t('Choorion ka rod')}>
      <div ref={row} role="group" aria-label={t('Qism')} className="no-bar flex gap-2 overflow-x-auto px-4 pb-3 pt-2.5 md:mx-auto md:max-w-store md:flex-wrap md:justify-center md:px-8">
        {chips.map((item) => (
          <button key={item.slug} type="button" data-tag={item.slug} aria-pressed={item.slug === tag} onClick={() => void choose(item.slug)} className={`chip shrink-0 ${item.slug === tag ? 'border-ink bg-ink text-white' : 'border-ink/15 bg-white hover:border-ink'}`}>{t(item.label)}</button>
        ))}
      </div>
      <div className={`rod-stage relative isolate overflow-hidden transition-opacity ${state === 'loading' ? 'opacity-50' : ''}`}>
        <Stage key={hung[0]?.card.id + String(hung.length)} items={hung} turning={turning} />
        {state === 'failed' && <p role="alert" className="pb-4 text-center font-semibold text-gulabi-dark">{t('Internet ruk gaya. Tag dobara dabayein.')}</p>}
        {tag !== 'khaas' && state === 'ready' && (
          <p className="-mt-2 pb-6 text-center">
            <Link href={tag === 'all' ? '/shop' : `/category/${tag}`} className="inline-flex min-h-[44px] items-center gap-2 font-bold text-mor underline underline-offset-4"><LayoutGrid size={18} aria-hidden="true" />{open ? t('{0} ke sab {1} design ek sath', t(open.label), open.count) : t('Sab design ek sath dekhein')}</Link>
          </p>
        )}
      </div>
    </section>
  );
}

function Stage({ items, turning }: { items: RodItem[]; turning: Props['items'] }) {
  const t = useT();
  const count = items.length;
  const stage = useRef<HTMLDivElement>(null);
  const photos = useRef(new Map<number, HTMLDivElement>());
  const [slot, setSlot] = useState(0);
  const [near, setNear] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const [flat, setFlat] = useState(false);
  const [lens, setLens] = useState(1);
  const [viewing, setViewing] = useState(false);
  const front = wrap(slot, count);
  const item = items[front];
  const shapes = useMemo(() => turning.map((one) => one.shape), [turning]);
  const order = useMemo(() => items.map((one) => turning.findIndex((other) => other.card.id === one.card.id)), [items, turning]);

  /** Live numbers, kept outside React so that moving never re-renders. */
  const motion = useRef({
    at: 0, speed: 0, target: 0 as number | null, drag: false, zoom: 0, near: false, turn: 0, turnSpeed: 0,
    lens: 1, lensTo: 1, panY: 0, swing: 0, swingSpeed: 0, last: 0, frame: 0, since: 0,
    places: [] as Array<{ slot: number; x: number; half: number }>,
  });
  const wake = useRef<() => void>(() => undefined);

  useEffect(() => {
    const box = stage.current;
    if (!box || !count) return;
    const m = motion.current;
    const cards = photos.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const board = document.createElement('canvas');
    board.setAttribute('aria-hidden', 'true');
    board.className = 'pointer-events-none absolute inset-0 h-full w-full';
    box.prepend(board);
    const ready = new Set<number>();
    const here = () => order[wrap(Math.round(m.at), count)];
    let scene: Scene | null = createScene(board, shapes, order, (index) => {
      ready.add(index);
      if (index === here()) setDrawn(true);
      wake.current();
    });
    if (!scene) { board.remove(); queueMicrotask(() => setFlat(true)); }
    let width = box.clientWidth, tall = box.clientHeight, visible = true, shown = Number.NaN;

    /** Where everything hangs when `middle` is in front. The next one on each side is made to fit whole. */
    const arrange = (middle: number, reach: number, sizes: (slot: number) => number) => {
      const places = new Map<number, { x: number; scale: number }>([[middle, { x: 0, scale: 1 }]]);
      const half = (at: number, yaw: (one: RodItem) => number) => { const one = items[wrap(at, count)]; return wideness(one, sizes(at), yaw(one)) / 2; };
      for (const side of [-1, 1]) {
        let edge = half(middle, frontYaw) + 14;
        for (let k = 1; k <= reach; k += 1) {
          const own = half(middle + side * k, sideYaw);
          const scale = k === 1 ? Math.min(0.88, (width / 2 - 8 - edge) / 2 / own) : 0.88;
          places.set(middle + side * k, { x: side * (edge + own * scale), scale });
          edge += own * 2 * scale + 12;
        }
      }
      return places;
    };

    const paint = () => {
      const wide = width >= 700;
      const room = tall - ROD_Y - 10;
      const known = new Map<number, number>();
      const sizes = (at: number) => {
        const index = wrap(at, count);
        let size = known.get(index);
        if (size === undefined) { size = fit(items[index], Math.min(width * (wide ? 0.34 : 0.6), 440), room) * 0.9; known.set(index, size); }
        return size;
      };
      const reach = count === 1 ? 0 : Math.min(Math.ceil(width / 90) + 2, 14);
      const low = Math.floor(m.at), part = m.at - low;
      const a = arrange(low, reach + 1, sizes), b = arrange(low + 1, reach + 1, sizes);
      const blend = ease(part), zoom = ease(m.zoom);
      const poses: Pose[] = [];
      m.places = [];
      const seen = new Set<number>();
      let lensAt = { x: 0, y: 0 };
      for (let at = low - reach; at <= low + 1 + reach; at += 1) {
        const from = a.get(at), to = b.get(at);
        if (!from || !to || (count === 1 && at !== Math.round(m.at))) continue;
        const one = items[wrap(at, count)];
        const away = Math.abs(at - m.at), close = ease(Math.max(0, 1 - away)), side = Math.sign(at - m.at);
        let x = from.x + (to.x - from.x) * blend;
        x += side * zoom * (1 - close) * 60 - close * zoom * (wide ? 60 : width * 0.1);
        const own = sizes(at);
        const grow = between(1, (room * (one.shape ? 0.97 : 0.94)) / height(one, own), 1.2);
        const size = own * (from.scale + (to.scale - from.scale) * blend) * (1 + (grow - 1) * zoom * close);
        // Photos on both sides face the middle; bangles all hang the same way.
        const yaw = one.shape ? sideYaw(one) + (frontYaw(one) - sideYaw(one)) * close + close * m.turn : side * sideYaw(one) * (1 - close);
        const half = wideness(one, size, yaw) / 2;
        // One that would be cut by the edge of the screen fades away instead.
        const fade = close > 0.5 ? 1 : ease(between(0, (width / 2 + half * 0.4 + 4 - Math.abs(x) - half) / (half * 0.4), 1));
        if (fade <= 0) continue;
        m.places.push({ slot: at, x, half });
        const swing = m.swing * (0.75 + 0.25 * Math.cos(at * 1.7)), ghost = zoom * (1 - close) * 0.86;
        poses.push({ index: order[wrap(at, count)], x, z: close * 60 - (1 - close) * 20 * Math.min(away, 3), yaw, swing, size, ghost, fade, wide: size * one.card.ratio });
        if (at === Math.round(m.at)) lensAt = { x, y: tall / 2 - ROD_Y - CORD - (height(one, size) - CORD) * 0.5 + m.panY };
        if (!one.shape) {
          const card = cards.get(at);
          if (card) {
            seen.add(at);
            const w = size * one.card.ratio;
            card.style.width = `${w}px`;
            card.style.height = `${size}px`;
            card.style.transform = `perspective(1500px) translate3d(${x - w / 2}px, 0, ${close * 60}px) rotateZ(${-swing}rad) rotateY(${yaw}rad)`;
            card.style.opacity = String(fade * (1 - ghost));
            card.style.visibility = 'visible';
          }
        }
      }
      cards.forEach((card, at) => { if (!seen.has(at)) card.style.visibility = 'hidden'; });
      const power = m.lens;
      scene?.draw({ width, height: tall, rodY: ROD_Y, rodGhost: zoom * 0.6, poses, lens: power > 1.001 ? { scale: power, x: lensAt.x * (power - 1) / power, y: lensAt.y * (power - 1) / power } : undefined });
      const now = Math.round(m.at);
      if (now !== shown) { shown = now; setSlot(now); setDrawn(here() < 0 || ready.has(here())); }
    };

    const tick = (time: number) => {
      const step = Math.min(50, time - (m.last || time - 16)) / 16.7;
      m.last = time;
      const before = m.at;
      let moving = m.drag;
      if (!m.drag && m.target !== null) {
        const gap = m.target - m.at;
        m.at += gap * Math.min(1, 0.14 * step);
        if (Math.abs(gap) < 0.002) { m.at = m.target; m.target = null; } else moving = true;
      }
      const aim = m.near ? 1 : 0;
      if (m.zoom !== aim) {
        m.zoom = Math.abs(aim - m.zoom) < 0.004 ? aim : m.zoom + (aim - m.zoom) * Math.min(1, 0.13 * step);
        moving = true;
      }
      if (m.lens !== m.lensTo) {
        m.lens = Math.abs(m.lensTo - m.lens) < 0.004 ? m.lensTo : m.lens + (m.lensTo - m.lens) * Math.min(1, 0.16 * step);
        moving = true;
      }
      if (!m.drag) {
        if (Math.abs(m.turnSpeed) > 0.0006) { m.turn += m.turnSpeed * step; m.turnSpeed *= Math.pow(0.95, step); moving = true; }
        // Away from close-up, or after it, the bangle comes back to its best side.
        else if (!m.near && m.turn !== 0 && m.since === 0) {
          const home = Math.round(m.turn / (Math.PI * 2)) * Math.PI * 2;
          m.turn = Math.abs(m.turn - home) < 0.004 ? 0 : m.turn + (home - m.turn) * Math.min(1, 0.1 * step);
          moving = true;
        }
      }
      // A little hello: the front one turns once to each side, then rests.
      if (m.since !== 0 && !calm) {
        if (m.since < 0) m.since = time;
        const age = (time - m.since) / 1000;
        m.turn = Math.sin(age * 1.5) * 0.42 * Math.max(0, 1 - age / 8.4);
        if (age > 8.4) { m.turn = 0; m.since = 0; }
        moving = true;
      }
      // Hooks are loose: what hangs lags behind the slide and swings out.
      const pull = calm ? 0 : (m.at - before) * 0.9;
      m.swingSpeed += (-m.swing * 0.055 + pull * 0.09) * step;
      m.swingSpeed *= Math.pow(0.93, step);
      m.swing = between(-0.22, m.swing + m.swingSpeed * step, 0.22);
      if (Math.abs(m.swing) + Math.abs(m.swingSpeed) > 0.0006) moving = true; else { m.swing = 0; m.swingSpeed = 0; }
      paint();
      m.frame = moving && visible ? requestAnimationFrame(tick) : 0;
      if (!m.frame) m.last = 0;
    };
    wake.current = () => { if (!m.frame && visible) m.frame = requestAnimationFrame(tick); };
    m.since = calm || order[0] < 0 ? 0 : -1;

    const resize = new ResizeObserver(() => { width = box.clientWidth; tall = box.clientHeight; scene?.resize(); paint(); });
    resize.observe(box);
    const watch = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake.current(); });
    watch.observe(box);
    const lost = (event: Event) => { event.preventDefault(); scene = null; board.remove(); setFlat(true); };
    board.addEventListener('webglcontextlost', lost);
    wake.current();
    return () => { cancelAnimationFrame(m.frame); m.frame = 0; resize.disconnect(); watch.disconnect(); board.removeEventListener('webglcontextlost', lost); board.remove(); scene?.destroy(); scene = null; };
  }, [shapes, order, items, count]);

  const touch = useCallback(() => { const m = motion.current; if (m.since !== 0) m.since = 0; }, []);
  const magnify = useCallback((to: number) => {
    const m = motion.current;
    m.lensTo = between(1, to, MAX_LENS);
    if (m.lensTo === 1) m.panY = 0;
    setLens(m.lensTo);
    wake.current();
  }, []);
  const go = useCallback((to: number) => {
    touch();
    magnify(1);
    const m = motion.current;
    m.target = to;
    m.turnSpeed = 0;
    wake.current();
  }, [touch, magnify]);
  const nudge = (by: number) => go(Math.round(motion.current.target ?? motion.current.at) + by);
  const zoom = useCallback((open: boolean) => {
    touch();
    if (!open) magnify(1);
    motion.current.near = open;
    setNear(open);
    // Close up needs the whole screen: bangle, sizes and cart button together.
    if (open) stage.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    wake.current();
  }, [touch, magnify]);

  // One finger slides the rod, or turns the piece when it is close. Two fingers magnify.
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const press = useRef({ start: 0, moved: 0, time: 0, spread: 0, lens: 1 });
  const spread = () => { const [a, b] = [...fingers.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const onDown = (event: React.PointerEvent) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest('a,button')) return;
    fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.current.size === 2) { press.current.spread = spread(); press.current.lens = motion.current.lens; press.current.moved = 99; stage.current?.setPointerCapture(event.pointerId); }
    else press.current = { start: motion.current.at, moved: 0, time: event.timeStamp, spread: 0, lens: 1 };
  };
  const onMove = (event: React.PointerEvent) => {
    const last = fingers.current.get(event.pointerId), p = press.current, m = motion.current;
    if (!last) return;
    const dx = event.clientX - last.x, dy = event.clientY - last.y;
    last.x = event.clientX; last.y = event.clientY;
    if (fingers.current.size === 2) {
      if (m.near && item?.shape) { m.lensTo = m.lens = between(1, p.lens * (spread() / p.spread), MAX_LENS); if (m.lens === 1) m.panY = 0; setLens(m.lens); wake.current(); }
      return;
    }
    p.moved += Math.abs(dx) + (m.lens > 1 ? Math.abs(dy) : 0);
    if (p.moved < 6) return;
    if (!m.drag) { touch(); m.drag = true; m.target = null; m.speed = 0; stage.current?.setPointerCapture(event.pointerId); }
    const elapsed = Math.max(8, event.timeStamp - p.time);
    if (m.near && item?.shape) {
      const turn = (dx * 0.0105) / m.lens;
      m.turn += turn;
      m.turnSpeed = m.turnSpeed * 0.4 + (turn / elapsed) * 16.7 * 0.6;
      if (m.lens > 1) { const edge = (stage.current?.clientHeight ?? 300) * 0.4; m.panY = between(-edge, m.panY + dy / m.lens, edge); }
    } else {
      const slide = -dx / 118;
      m.at += slide;
      m.speed = m.speed * 0.4 + (slide / elapsed) * 16.7 * 0.6;
    }
    p.time = event.timeStamp;
    wake.current();
  };
  const onUp = (event: React.PointerEvent) => {
    const p = press.current, m = motion.current;
    if (!fingers.current.delete(event.pointerId)) return;
    if (fingers.current.size) { p.time = event.timeStamp; return; }
    if (m.drag) {
      m.drag = false;
      if (event.timeStamp - p.time > 90) { m.speed = 0; m.turnSpeed = 0; }
      if (!(m.near && item?.shape)) {
        let to = Math.round(m.at + m.speed * 9);
        // A short flick always moves on by one.
        if (to === Math.round(p.start) && Math.abs(m.at - p.start) > 0.18) to += Math.sign(m.at - p.start);
        m.target = to;
      }
      wake.current();
      return;
    }
    if (event.type !== 'pointerup' || p.moved >= 6) return;
    const box = stage.current?.getBoundingClientRect();
    if (!box) return;
    const x = event.clientX - box.left - box.width / 2, now = Math.round(m.at);
    const hit = [...m.places].sort((a, b) => Math.abs(a.slot - now) - Math.abs(b.slot - now)).find((place) => Math.abs(x - place.x) <= place.half + 6);
    if (m.near) {
      if (!hit || hit.slot !== now) { if (m.lens === 1) zoom(false); return; }
      if (item?.shape) magnify(m.lens > 1 ? 1 : 2.2); else setViewing(true);
      return;
    }
    if (hit && hit.slot !== now) go(hit.slot); else if (hit) zoom(true);
  };

  if (!item) return <p className="py-20 text-center text-muted">{t('Is qism mein abhi kuch nahi.')}</p>;
  const around = Array.from({ length: Math.min(13, count) }, (_, k) => slot - Math.floor(Math.min(13, count) / 2) + k).filter((at) => !items[wrap(at, count)].shape);
  const still = item.shape && (flat || !drawn) ? item.shape.art : '';
  return (
    <>
      <div
        ref={stage}
        className={`rod relative h-[min(96vw,380px,100dvh-506px)] min-h-[256px] scroll-mt-14 md:h-[clamp(340px,100dvh-470px,540px)] md:scroll-mt-[72px] ${lens > 1 ? '!touch-none' : ''}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {around.map((at) => {
          const { card } = items[wrap(at, count)];
          return (
            <div key={at} ref={(node) => { if (node) photos.current.set(at, node); else photos.current.delete(at); }} className="rod-photo" style={{ top: ROD_Y + CORD, visibility: 'hidden' }}>
              <Photo src={card.photo} alt={at === slot ? t.title(card.title) : ''} ratio={card.ratio} eager className="!h-full !bg-white" />
            </div>
          );
        })}
        {flat && <span aria-hidden="true" className="absolute inset-x-1.5 top-4 h-2.5 rounded-full bg-gradient-to-b from-[#4a4442] to-[#17130f]" />}
        {still && (
          // eslint-disable-next-line @next/next/no-img-element -- ready-made small webp
          <img src={`/rod/${still}-front.webp`} alt={item.name} draggable={false} className="pointer-events-none absolute left-1/2 top-[20px] h-[calc(100%-40px)] w-[74%] max-w-[460px] -translate-x-1/2 object-contain object-top" />
        )}
        {near && lens === 1 && (
          <Link href={productPath(item.card.id)} prefetch={false} className="price-tag absolute right-3 top-[22px] z-10 md:right-[max(8%,calc(50%-300px))]">
            <span aria-hidden="true" className="mx-auto block h-9 w-px bg-ink/50" />
            <span className="block w-[104px] rounded-t-[18px] rounded-b-md bg-ink px-2 pb-3 pt-2 text-center text-white shadow-lg md:w-[132px]">
              <span aria-hidden="true" className="mx-auto mb-2 block size-3 rounded-full bg-page shadow-inner" />
              <span className="block font-display text-[1.35rem] leading-none tabular-nums md:text-3xl">{rupees(item.card.price)}</span>
              {item.card.was > 0 && <s className="mt-1 block text-xs text-white/65 tabular-nums">{rupees(item.card.was)}</s>}
              <span className="mt-2 block text-xs font-semibold underline underline-offset-4">{t('Tafseel dekhein')}</span>
            </span>
          </Link>
        )}
        {near && !flat && (
          <div className="absolute bottom-1 right-3 z-10 flex flex-col overflow-hidden rounded-full border border-ink/15 bg-white/95 md:right-[max(8%,calc(50%-280px))]">
            {item.shape ? (
              <>
                <button type="button" aria-label={t('Aur bara karein')} disabled={lens >= MAX_LENS} onClick={() => magnify(lens + 0.7)} className="grid size-11 place-items-center disabled:opacity-30"><Plus size={20} aria-hidden="true" /></button>
                <button type="button" aria-label={t('Chhota karein')} disabled={lens <= 1} onClick={() => magnify(lens - 0.7)} className="grid size-11 place-items-center border-t border-line disabled:opacity-30"><Minus size={20} aria-hidden="true" /></button>
              </>
            ) : <button type="button" aria-label={t('Photo bari karein')} onClick={() => setViewing(true)} className="grid size-11 place-items-center"><Maximize2 size={18} aria-hidden="true" /></button>}
          </div>
        )}
      </div>

      <Details key={item.card.id + String(near)} item={item} near={near} onNear={zoom} onNudge={nudge} place={`${String(front + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`} />
      {viewing && <Viewer title={item.card.title} photos={item.card.photos ?? [{ url: item.card.photo, ratio: item.card.ratio }]} onClose={() => setViewing(false)} />}
    </>
  );
}

const round = 'grid size-12 shrink-0 place-items-center rounded-full border border-ink/20 bg-white text-ink transition-colors hover:border-ink';

function Details({ item, near, onNear, onNudge, place }: { item: RodItem; near: boolean; onNear: (open: boolean) => void; onNudge: (by: number) => void; place: string }) {
  const t = useT();
  const { card, name } = item;
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const mustPick = card.options.length > 1;
  return (
    <div className="wrap pb-6 text-center md:pb-10">
      <h2 aria-live="polite" className="mx-auto line-clamp-1 max-w-2xl font-display text-[1.75rem] leading-[1.15] md:text-[2.75rem]">{name}</h2>
      <div className="mt-1 flex justify-center"><Price price={option?.price ?? card.price} was={card.was} /></div>
      {near ? (
        <div className="mx-auto mt-3 max-w-md text-left">
          {mustPick && <OptionPicker options={card.options} value={option} missing={missing} onChange={(next) => { setOption(next); setMissing(false); }} />}
          <div className="mt-3 flex items-center gap-2.5">
            <button type="button" onClick={() => onNudge(-1)} aria-label={t('Pichli choori')} className={round}><ChevronLeft size={22} aria-hidden="true" /></button>
            <button type="button" onClick={() => (mustPick && !option ? setMissing(true) : addToCart(card, option))} className="btn-main flex-1"><ShoppingBag size={20} aria-hidden="true" /> {t('Add to Cart')}</button>
            <button type="button" onClick={() => onNudge(1)} aria-label={t('Agli choori')} className={round}><ChevronRight size={22} aria-hidden="true" /></button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-sm text-muted">
            <button type="button" onClick={() => onNear(false)} className="inline-flex min-h-[44px] items-center gap-1.5 text-[.95rem] font-semibold text-ink"><ArrowLeft size={18} aria-hidden="true" />{t('Wapas')}</button>
            <span>{item.shape ? t('Ungli se ghumayein') : t('Photo dabayein, bari hogi')}</span>
            <span className="min-w-[70px] text-right tabular-nums">{place}</span>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center justify-center gap-3">
          <button type="button" onClick={() => onNudge(-1)} aria-label={t('Pichli choori')} className={round}><ChevronLeft size={22} aria-hidden="true" /></button>
          <button type="button" onClick={() => onNear(true)} className="btn min-w-[170px] border border-ink bg-transparent hover:bg-ink hover:text-white">{t('Qareeb se dekhein')}</button>
          <button type="button" onClick={() => onNudge(1)} aria-label={t('Agli choori')} className={round}><ChevronRight size={22} aria-hidden="true" /></button>
        </div>
      )}
    </div>
  );
}

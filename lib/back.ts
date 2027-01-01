'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/*
 * Going back. The arrow on the page and the phone's own button do the same thing: an open card or
 * photo closes first, then the page before comes back at the very spot it was left at, with the
 * same kind, photo and list.
 */
type Spot = { y: number; x: Map<string, number> };
const spots = new Map<string, Spot>();
const kept = new Map<string, unknown>();
const open: Array<{ close: () => void; left: boolean }> = [];
/** Steps back that closing a card made itself: nobody needs to answer those. */
let quiet = 0;
/** Cards that closed in this moment; the history steps over all of them at once. */
let closing = 0;
let returning = false;
let restoring = false;
let waiting = '';
let rendered = '';
let started = false;

const here = () => window.location.pathname + window.location.search;
const MOVES = 'primehub-moves';
const moves = () => Number(sessionStorage.getItem(MOVES)) || 0;
/** Another step inside the shop that the back arrow can undo. */
export const stepped = (by = 1) => { try { sessionStorage.setItem(MOVES, String(Math.max(0, moves() + by))); } catch { /* private browsing */ } };
/** Is there a page of this shop to go back to, or did she come straight here from outside? */
export const canGoBack = () => { try { return moves() > 0; } catch { return window.history.length > 1; } };

function save(event: Event) {
  if (restoring || waiting) return;
  const key = here();
  const spot = spots.get(key) ?? { y: 0, x: new Map() };
  spots.set(key, spot);
  if (event.target === document) spot.y = window.scrollY;
  else if (event.target instanceof HTMLElement && event.target.dataset.keep) spot.x.set(event.target.dataset.keep, event.target.scrollLeft);
}

/** Lists grow while they load, so the spot is asked for until the page is long enough and stays still. */
function restore(key: string) {
  waiting = '';
  const spot = spots.get(key);
  if (!spot) return;
  restoring = true;
  const begun = performance.now();
  let still = 0;
  const stop = () => {
    restoring = false;
    for (const name of ['touchstart', 'wheel', 'keydown'] as const) window.removeEventListener(name, stop);
  };
  const tick = () => {
    if (!restoring) return;
    for (const [name, left] of spot.x) {
      const row = document.querySelector<HTMLElement>(`[data-keep="${name}"]`);
      if (row && Math.abs(row.scrollLeft - left) > 2) row.scrollTo({ left, behavior: 'instant' });
    }
    if (Math.abs(window.scrollY - spot.y) > 1) { window.scrollTo({ top: spot.y, behavior: 'instant' }); still = 0; } else still += 1;
    const time = performance.now() - begun;
    if (time > 5000 || (still > 20 && time > 500)) stop(); else requestAnimationFrame(tick);
  };
  for (const name of ['touchstart', 'wheel', 'keydown'] as const) window.addEventListener(name, stop, { passive: true });
  tick();
}

/** Called once, when the shop opens. */
export function startBack() {
  if (started) return;
  started = true;
  rendered = window.location.pathname;
  window.addEventListener('scroll', save, { capture: true, passive: true });
  window.addEventListener('pointerdown', () => { returning = false; }, { capture: true, passive: true });
  window.addEventListener('popstate', () => {
    if (quiet > 0) { quiet -= 1; return; }
    const top = open.pop();
    if (top) { top.close(); return; }
    stepped(-1);
    returning = true;
    if (window.location.pathname === rendered) requestAnimationFrame(() => restore(here())); else waiting = here();
  });
}

/** Called when another page has just been drawn, before it is seen. */
export function arrived(path: string) {
  if (path === rendered) return;
  rendered = path;
  if (waiting) restore(waiting); else stepped();
}

/** State that is still there when she comes back to the page; a fresh visit starts anew. */
export function useKept<T>(name: string, first: T) {
  const key = `${usePathname()} ${name}`;
  const [value, setValue] = useState<T>(() => (returning && kept.has(key) ? kept.get(key) as T : first));
  useEffect(() => { kept.set(key, value); }, [key, value]);
  return [value, setValue] as const;
}
export const isReturning = () => returning;

/** While this is on the screen, back closes it instead of leaving the page. Returns what to call before leaving by a link. */
export function useBackCloses(onClose: () => void) {
  const latest = useRef(onClose);
  useEffect(() => { latest.current = onClose; });
  const me = useRef<(typeof open)[number] | null>(null);
  useEffect(() => {
    const entry = { close: () => latest.current(), left: false };
    me.current = entry;
    open.push(entry);
    window.history.pushState({ ...window.history.state, card: open.length }, '');
    return () => {
      const at = open.indexOf(entry);
      if (at < 0) return;
      open.splice(at, 1);
      if (entry.left) return;
      closing += 1;
      if (closing === 1) queueMicrotask(() => { const count = closing; closing = 0; quiet += 1; window.history.go(-count); });
    };
  }, []);
  return () => { if (me.current) me.current.left = true; };
}

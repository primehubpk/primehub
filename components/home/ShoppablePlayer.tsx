'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Heart,
  Link2,
  MessageCircle,
  Pencil,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Send,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SkipForward,
  X,
} from 'lucide-react';
import { normalizeProductVariants, useCartStore, type VariantModalProduct } from '@/lib/cartStore';
import { productMatchesCategory } from '@/lib/categoryUtils';
import { orderNewArrivals } from '@/lib/newArrivalsOrder';
import { cardSizeDescription, getCardSizeOptions, shortCardSize } from '@/lib/cardSizeLabels';
import { getMegaDealAvailableSizes } from '@/lib/glassOffers';
import { getVerifiedDealProduct } from '@/lib/verifiedDealProduct';
import {
  availableStockOf,
  discountOf,
  imageCandidatesOf,
  originalOf,
  priceOf,
  titleOf,
  type Category,
  type Product,
} from '@/components/shop/ShopTypes';
import { useHomeProductEditor } from '@/components/home/HomeProductEditProvider';
import { useSettings } from '@/lib/useSettings';
import './shoppable-player.css';

// Admin-only music manager; loaded on demand so customers never download it.
const PlayerAdminManager = dynamic(() => import('@/components/admin/PlayerAdminManager'), { ssr: false });

const FRAME_MS = 3200;
const VIDEO_MS = 12000;
const MAX_FRAMES = 3;
/** Player tag that plays the newest products, newest first, through to the end. */
const NEW_TAG = 'New Arrivals';
const MUSIC_KEY = 'ph-player-music';
/** Real sizes a compact catalogue product offers (packs and wrong hand-size labels are left out). */
function productSizeList(product: Product): string[] {
  const record = product as unknown as { title?: unknown; name?: unknown; category?: unknown; availableSizes?: unknown };
  return getCardSizeOptions({ title: String(record.title || record.name || ''), category: String(record.category || ''), availableSizes: record.availableSizes });
}
const NEW_ARRIVALS_LIMIT = 60;
const DEVICE_KEY = 'ph-player-device';
const LIKED_KEY = 'ph-player-liked';
const NAME_KEY = 'ph-player-name';
const SWIPE_KEY = 'ph-player-swipe-seen';
const FALLBACK_WHATSAPP = '923238878009';

/** Admin number like "0303 598 676" / "+92 303..." -> "92303..." for wa.me. */
function waDigits(value: unknown): string {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) digits = `92${digits}`;
  return digits.length >= 11 ? digits : '';
}

/** "https://any-host/products/x.webp?v=1" -> "products/x.webp" (same file on either image host). */
function photoPathKey(url: string) {
  try { return new URL(url, 'https://x').pathname.replace(/^\/+/, ''); } catch { return url; }
}

/** Wholesale/jewellery options are packs ("3 Packs — Sizes 8/10/12 — 9 Dozen Total"), not hand sizes. */
function isPackOption(value: string) {
  return /dozen|packs?\b|sets?\b|pairs?\b|pcs|pieces?|box/i.test(value);
}
function optionChipLabel(value: string) {
  if (!isPackOption(value)) return shortCardSize(value);
  const amounts = value.match(/\d+(?:\.\d+)?\s*(?:dozen|packs?|sets?|pairs?|pcs|pieces?|boxe?s?)\b/gi);
  if (amounts?.length) return amounts[amounts.length - 1].replace(/\s+/g, ' ');
  const head = value.split(/\s+[—–-]\s+|\s*\(/)[0].trim() || value;
  return head.length > 22 ? `${head.slice(0, 21)}…` : head;
}

function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.92 9.92 0 1 0 12.04 2Zm0 18.13a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.07.89.9-2.99-.2-.31a8.22 8.22 0 1 1 6.86 3.74Zm4.5-6.15c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.16.25-.63.8-.78.97-.14.16-.29.18-.53.06a6.7 6.7 0 0 1-3.32-2.9c-.25-.43.25-.4.71-1.33.08-.16.04-.3-.02-.42-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.73 2.73 0 0 0-.86 2.04c0 1.2.88 2.37 1 2.53.12.16 1.73 2.64 4.19 3.7 1.56.67 2.17.73 2.95.61.47-.07 1.46-.6 1.67-1.17.2-.58.2-1.07.14-1.17-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

type Counts = { likes: number; comments: number };
type PlayerComment = { id: string; name: string; text: string; createdAt: string | null; parentId?: string | null; isAdmin?: boolean };
type Track = { id: string; title: string; kind: 'song' | 'naat'; url: string };
type MusicMode = 'off' | 'song' | 'naat';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledWithSeed<T>(items: T[], seed: number): T[] {
  const random = mulberry32(seed);
  const result = items.slice();
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

/** Avoid long runs of the same category when the whole catalogue is shuffled. */
function spreadCategories(items: Product[]): Product[] {
  const out = items.slice();
  const key = (product: Product) => String(product.category || product.categoryId || '');
  for (let index = 1; index < out.length; index += 1) {
    if (key(out[index]) !== key(out[index - 1])) continue;
    let probe = index + 1;
    while (probe < out.length && key(out[probe]) === key(out[index - 1])) probe += 1;
    if (probe < out.length) [out[index], out[probe]] = [out[probe], out[index]];
  }
  return out;
}

function isDirectVideo(url: unknown) {
  return typeof url === 'string' && /\.(mp4|webm|mov)(\?.*)?$/i.test(url.trim());
}

function getDeviceId() {
  try {
    let value = localStorage.getItem(DEVICE_KEY);
    if (!value) {
      value = (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : '')
        || `d${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
      localStorage.setItem(DEVICE_KEY, value);
    }
    return value;
  } catch {
    return `anon${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36)}`;
  }
}

/** Copy text even where the async Clipboard API is blocked (http pages, some in-app browsers). */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch { /* fall through to the legacy copy */ }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, value.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function money(value: number) {
  return `Rs. ${Math.round(value).toLocaleString('en-PK')}`;
}

function timeAgo(iso: string | null) {
  if (!iso) return '';
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'abhi';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} ghanta`;
  return `${Math.floor(seconds / 86400)} din`;
}

type Props = { products: Product[]; categories: Category[] };

export default function ShoppablePlayer({ products, categories }: Props) {
  const router = useRouter();
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const audioErrors = useRef(0);
  const fgRef = useRef<HTMLImageElement | null>(null);

  const addItem = useCartStore((state) => state.addItem);
  const openVariantModal = useCartStore((state) => state.openVariantModal);
  const variantOpen = useCartStore((state) => Boolean(state.variantModalProduct));

  const [tag, setTag] = useState('all');
  const [seed, setSeed] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [frameState, setFrameState] = useState({ id: '', n: 0 });
  const [cycle, setCycle] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [nativeFs, setNativeFs] = useState(false);
  const [pseudoFs, setPseudoFs] = useState(false);
  const [toast, setToast] = useState('');
  const [tagsOpen, setTagsOpen] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [busy, setBusy] = useState(false);
  const [fitCover, setFitCover] = useState(false);

  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<PlayerComment[]>([]);
  const [commentsState, setCommentsState] = useState<'idle' | 'loading' | 'error'>('idle');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [commentError, setCommentError] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [startId, setStartId] = useState('');
  const lastShownRef = useRef('');

  const [tracks, setTracks] = useState<Track[]>([]);
  const [musicOpen, setMusicOpen] = useState(false);
  const [musicMode, setMusicMode] = useState<MusicMode>('off');
  const [trackIndex, setTrackIndex] = useState(0);
  const [volume, setVolume] = useState(0.25);
  const [musicNote, setMusicNote] = useState('');

  // Admin-only tools (shown only when an admin session is active on this browser).
  const adminEditor = useHomeProductEditor();
  const [adminOpen, setAdminOpen] = useState(false);
  const [musicAdminOpen, setMusicAdminOpen] = useState(false);
  const [sharedTag, setSharedTag] = useState('');
  const [tracksVersion, setTracksVersion] = useState(0);
  // Likes/comments service answered "unavailable" (e.g. on Cloudflare Workers): hide those buttons.
  const [engageOff, setEngageOff] = useState(false);
  // Like/Comments appear only after the service answered once with real data (no taps that can only fail).
  const [engageOn, setEngageOn] = useState(false);
  const [copyFallback, setCopyFallback] = useState('');
  const [showSwipeHint, setShowSwipeHint] = useState(false);
  const [sizeNudge, setSizeNudge] = useState(false);
  const { settings } = useSettings();
  const whatsappNumber = waDigits(settings?.contact?.whatsappNumber) || waDigits(settings?.whatsappNumber) || FALLBACK_WHATSAPP;

  // First-visit hint: show once per device, hide after the first swipe/tap or a few seconds.
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(SWIPE_KEY) === '1'; } catch { seen = true; }
    if (seen) return;
    const show = window.setTimeout(() => setShowSwipeHint(true), 1200);
    const hide = window.setTimeout(() => setShowSwipeHint(false), 7500);
    return () => { window.clearTimeout(show); window.clearTimeout(hide); };
  }, []);
  const dismissSwipeHint = useCallback(() => {
    setShowSwipeHint(false);
    try { localStorage.setItem(SWIPE_KEY, '1'); } catch { /* optional */ }
  }, []);

  const fullscreen = nativeFs || pseudoFs;

  // ----- photo framing ---------------------------------------------------------
  // focus.json (built offline from every catalogue photo) says where the bangles are inside each photo.
  // Normal view zooms onto that box so the frame is full of product (no empty band / background);
  // fullscreen shows the whole, untouched photo.
  const [focusMap, setFocusMap] = useState<Record<string, number[]> | null>(null);
  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState({ src: '', w: 0, h: 0 });
  const frameObserver = useRef<ResizeObserver | null>(null);
  // The photo frame takes the photo's own shape, so the whole photo fills it: no cut and no empty band.
  const [frameRatio, setFrameRatio] = useState(0.8);
  const [wideScreen, setWideScreen] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 900px)');
    const update = () => setWideScreen(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  useEffect(() => {
    if (!natural.w || !natural.h) return;
    const [low, high] = wideScreen ? [0.85, 1.5] : [0.66, 1.5];
    setFrameRatio(Math.min(high, Math.max(low, natural.w / natural.h)));
  }, [natural.w, natural.h, wideScreen]);
  // Callback ref: measures the photo frame as soon as it exists and whenever it resizes.
  const frameRef = useCallback((node: HTMLDivElement | null) => {
    frameObserver.current?.disconnect();
    frameObserver.current = null;
    if (!node) return;
    const measure = () => {
      const w = Math.round(node.clientWidth), h = Math.round(node.clientHeight);
      setFrameSize((current) => (current.w === w && current.h === h ? current : { w, h }));
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      frameObserver.current = new ResizeObserver(measure);
      frameObserver.current.observe(node);
    }
  }, []);
  useEffect(() => {
    let cancelled = false;
    // Keyed by file path, so the same photo matches whether it is served from images.primehubmall.com or r2.dev.
    fetch('/visual-search/focus.json').then((r) => (r.ok ? r.json() : null)).then((data: Record<string, number[]> | null) => {
      if (cancelled || !data) return;
      const byPath: Record<string, number[]> = {};
      for (const [url, box] of Object.entries(data)) byPath[photoPathKey(url)] = box;
      setFocusMap(byPath);
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, []);
  // A cached photo can finish loading before React sees onLoad; read its size after every render instead.
  useEffect(() => {
    const el = fgRef.current;
    if (!el || !el.complete || !el.naturalWidth) return;
    const src = el.getAttribute('src') || '';
    setNatural((current) => (current.src === src && current.w === el.naturalWidth && current.h === el.naturalHeight ? current : { src, w: el.naturalWidth, h: el.naturalHeight }));
  });

  // ----- catalogue -> playlist -------------------------------------------------
  const playable = useMemo(
    () => products.filter((product) => product && product.id && imageCandidatesOf(product).length > 0),
    [products],
  );

  const newArrivals = useMemo(
    () => orderNewArrivals(playable as Parameters<typeof orderNewArrivals>[0]).slice(0, NEW_ARRIVALS_LIMIT) as unknown as Product[],
    [playable],
  );

  // Size tags (2.2, 2.4, 2.6, 2.8 ...): each shows the size text written in the product variants,
  // e.g. "Size 2.6 - Sawa 2 (Regular standard size)", and plays every product offered in that size.
  const sizeTags = useMemo(() => {
    const byKey = new Map<string, { count: number; texts: Map<string, number> }>();
    for (const product of playable) {
      const seen = new Set<string>();
      for (const size of productSizeList(product)) {
        const key = shortCardSize(size);
        if (!/^\d+(?:\.\d+)?$/.test(key) || seen.has(key)) continue;
        seen.add(key);
        const entry = byKey.get(key) || { count: 0, texts: new Map<string, number>() };
        entry.count += 1;
        if (/\s+-\s+|\(/.test(size)) entry.texts.set(size, (entry.texts.get(size) || 0) + 1);
        byKey.set(key, entry);
      }
    }
    return Array.from(byKey, ([key, entry]) => {
      const written = Array.from(entry.texts).sort((a, b) => b[1] - a[1])[0]?.[0];
      const described = written || cardSizeDescription(key, 'bangles');
      return { id: `size:${key}`, key, label: `Size ${described}`, count: entry.count };
    })
      .filter((item) => item.count >= 3)
      .sort((a, b) => Number(a.key) - Number(b.key));
  }, [playable]);
  const sizeKeyByLabel = useMemo(() => new Map(sizeTags.map((item) => [item.label, item.key])), [sizeTags]);

  const tags = useMemo(() => {
    const newTag = newArrivals.length ? [{ id: 'new-arrivals', label: NEW_TAG, count: newArrivals.length }] : [];
    const sizeTagList = sizeTags.map(({ id, label, count }) => ({ id, label, count }));
    return newTag.concat(sizeTagList, categories
      .filter((category) => category && category.active !== false)
      .slice()
      .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
      .map((category) => {
        const label = String(category.title || category.name || '').trim();
        return { id: category.id, label };
      })
      .filter((item) => item.label)
      .map((item) => ({
        ...item,
        count: playable.filter((product) => productMatchesCategory(item.label, product, categories)).length,
      }))
      .filter((item) => item.count > 0)
      .concat((() => {
        // Products can name a category that has no category record (e.g. "Wholesale"); still offer it as a tag.
        const known = new Set(categories.flatMap((category) => [String(category.title || category.name || '').trim().toLowerCase(), String(category.id)]));
        const counts = new Map<string, number>();
        for (const product of playable) {
          const name = String(product.category || '').trim();
          if (!name || known.has(name.toLowerCase()) || known.has(name) || /^[A-Za-z0-9_-]{16,}$/.test(name)) continue;
          counts.set(name, (counts.get(name) || 0) + 1);
        }
        return Array.from(counts, ([label, count]) => ({ id: `cat:${label}`, label, count })).filter((item) => item.count >= 3);
      })()));
  }, [categories, playable, newArrivals, sizeTags]);

  const filtered = useMemo(
    () => (tag === 'all' ? playable
      : tag === NEW_TAG ? newArrivals
      : sizeKeyByLabel.has(tag) ? playable.filter((product) => productSizeList(product).some((size) => shortCardSize(size) === sizeKeyByLabel.get(tag)))
      : playable.filter((product) => productMatchesCategory(tag, product, categories))),
    [tag, playable, categories, newArrivals, sizeKeyByLabel],
  );
  const idsKey = useMemo(() => filtered.map((product) => product.id).join('|'), [filtered]);
  const byId = useMemo(() => new Map(playable.map((product) => [product.id, product])), [playable]);

  const order = useMemo(() => {
    if (seed == null) return [] as string[];
    // New Arrivals play newest-first to the end; everything else is shuffled.
    const base = tag === NEW_TAG ? filtered : spreadCategories(shuffledWithSeed(filtered, seed));
    // Never show the same photo twice in one run: a product whose main photo was already shown
    // (duplicate listing / same photo reused) is skipped.
    const seenPhotos = new Set<string>();
    const ids: string[] = [];
    for (const item of base) {
      const photos = imageCandidatesOf(item).map(photoPathKey).filter(Boolean);
      if (!photos.length || seenPhotos.has(photos[0])) continue;
      photos.forEach((key) => seenPhotos.add(key));
      ids.push(item.id);
    }
    if (startId && ids.includes(startId)) return [startId, ...ids.filter((id) => id !== startId)];
    // After a reshuffle, do not start the new round with the product that was just on screen.
    if (ids.length > 1 && ids[0] === lastShownRef.current) ids.push(ids.shift() as string);
    return ids;
    // idsKey represents the filtered list identity so background refreshes do not reshuffle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, idsKey, startId]);

  const length = order.length;
  const index = length ? ((pos % length) + length) % length : 0;
  const product = length ? byId.get(order[index]) : undefined;
  const nextProduct = length > 1 ? byId.get(order[(index + 1) % length]) : undefined;
  useEffect(() => { if (product?.id) lastShownRef.current = product.id; }, [product?.id]);

  useEffect(() => {
    setSeed(Math.floor(Math.random() * 2 ** 31));
    try {
      const params = new URLSearchParams(window.location.search);
      const shared = params.get('pp');
      if (shared) setStartId(shared.slice(0, 160));
      const sharedCategory = params.get('pc');
      if (sharedCategory) setSharedTag(sharedCategory.slice(0, 120));
    } catch { /* optional */ }
    setName(() => {
      try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
    });
    try {
      const raw = JSON.parse(localStorage.getItem(LIKED_KEY) || '[]');
      if (Array.isArray(raw)) setLiked(new Set(raw.map(String).slice(0, 2000)));
    } catch { /* Local likes are optional. */ }
  }, []);

  // ----- visibility / pause rules ---------------------------------------------
  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onVisibility = () => setTabVisible(document.visibilityState === 'visible');
    const onFullscreen = () => setNativeFs(Boolean(document.fullscreenElement));
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPseudoFs(false); };
    document.addEventListener('visibilitychange', onVisibility);
    document.addEventListener('fullscreenchange', onFullscreen);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Fullscreen keeps playing even if the page section itself is scrolled out of view.
  const visibleNow = inView || fullscreen;
  const running = !userPaused && visibleNow && tabVisible && !variantOpen && !commentsOpen && !tagsOpen && !adminOpen && !musicAdminOpen && !copyFallback && length > 0;
  const musicRunning = !userPaused && visibleNow && tabVisible;

  // ----- slide timing -----------------------------------------------------------
  const images = useMemo(() => (product ? imageCandidatesOf(product).slice(0, MAX_FRAMES) : []), [product]);
  const video = product && isDirectVideo(product.videoUrl) ? String(product.videoUrl).trim() : '';
  const frames = video ? 1 : Math.max(1, images.length);
  const frame = product && frameState.id === product.id ? Math.min(frameState.n, frames - 1) : 0;

  const goNext = useCallback(() => {
    setCycle((value) => value + 1);
    setFrameState({ id: '', n: 0 });
    setPos((current) => {
      const next = current + 1;
      if (length > 1 && next >= length) {
        setSeed(Math.floor(Math.random() * 2 ** 31));
        return 0;
      }
      return next;
    });
  }, [length]);

  const goPrev = useCallback(() => {
    setCycle((value) => value + 1);
    setFrameState({ id: '', n: 0 });
    setPos((current) => (length ? (current - 1 + length) % length : 0));
  }, [length]);

  const onSegmentEnd = () => {
    if (!product) return;
    if (!video && frame < frames - 1) setFrameState({ id: product.id, n: frame + 1 });
    else goNext();
  };

  useEffect(() => {
    const node = videoRef.current;
    if (!node) return;
    if (running) void node.play().catch(() => undefined);
    else node.pause();
  }, [running, video, product?.id]);

  useEffect(() => {
    const first = nextProduct ? imageCandidatesOf(nextProduct)[0] : '';
    if (!first) return;
    const preload = new Image();
    preload.src = first;
  }, [nextProduct]);

  const flash = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? '' : current)), 2200);
  }, []);

  function selectTag(value: string) {
    setStartId('');
    setTag(value);
    setCycle((current) => current + 1);
    setFrameState({ id: '', n: 0 });
    setPos(0);
    setSeed(Math.floor(Math.random() * 2 ** 31));
    setUserPaused(false);
    setTagsOpen(false);
  }

  // ----- fullscreen -------------------------------------------------------------
  const exitFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => undefined);
    setPseudoFs(false);
  }, []);

  async function toggleFullscreen() {
    const element = stageRef.current;
    if (!element) return;
    if (fullscreen) {
      exitFullscreen();
      return;
    }
    if (element.requestFullscreen) {
      try {
        await element.requestFullscreen();
        return;
      } catch { /* Fall back to the in-page full view below. */ }
    }
    setPseudoFs(true);
  }

  // ----- swipe / tap ------------------------------------------------------------
  function onPointerDown(event: ReactPointerEvent) {
    swipeRef.current = { x: event.clientX, y: event.clientY };
  }
  function onPointerUp(event: ReactPointerEvent) {
    const start = swipeRef.current;
    swipeRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      dismissSwipeHint();
      if (dx < 0) goNext(); else goPrev();
    } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
      setUserPaused((value) => !value);
    }
  }

  function onKeyDown(event: ReactKeyboardEvent) {
    if ((event.target as HTMLElement).closest('input, textarea, button, a')) return;
    if (event.key === ' ') { event.preventDefault(); setUserPaused((value) => !value); }
    if (event.key === 'ArrowRight') goNext();
    if (event.key === 'ArrowLeft') goPrev();
  }

  // ----- product facts ----------------------------------------------------------
  const facts = useMemo(() => {
    if (!product) return null;
    const normalized = normalizeProductVariants(product as unknown as VariantModalProduct);
    const price = priceOf(product);
    const original = originalOf(product);
    // Same rule as the cart sheet: a marked-down product (compare price above price)
    // is sold at its product price; otherwise each variant may carry its own price.
    const marked = original > price;
    const effective = marked
      ? []
      : normalized.rows.map((row) => {
          const value = Number(row.price);
          return Number.isFinite(value) && value > 0 ? value : price;
        });
    const low = effective.length ? Math.min(...effective) : price;
    const high = effective.length ? Math.max(...effective) : price;
    return {
      hasVariants: normalized.hasVariants,
      sizes: normalized.sizes,
      colors: normalized.colors.map((color) => color.name).filter(Boolean),
      price,
      low,
      high,
      original,
      discount: discountOf(product),
      stock: availableStockOf(product),
    };
  }, [product]);

  const soldOut = Boolean(facts && facts.stock <= 0);

  // Compact catalogue records carry the size list (availableSizes) but not the full variant matrix,
  // so the full product (designs + their photos, sizes/packs, prices) is read once per product shown.
  const [fullById, setFullById] = useState<Record<string, VariantModalProduct>>({});
  const fullRequested = useRef(new Set<string>());
  useEffect(() => {
    const wanted = [product?.id, nextProduct?.id].filter((id): id is string => Boolean(id) && !fullRequested.current.has(String(id)));
    wanted.forEach((id) => {
      fullRequested.current.add(id);
      fetch(`/api/storefront/read?type=product&id=${encodeURIComponent(id)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          const full = data?.product as VariantModalProduct | undefined;
          if (full && String(full.id) === id) setFullById((current) => ({ ...current, [id]: full }));
        })
        .catch(() => { fullRequested.current.delete(id); });
    });
  }, [product?.id, nextProduct?.id]);
  const variantInfo = useMemo(() => {
    const full = product ? fullById[product.id] : undefined;
    if (!full) return null;
    const normalized = normalizeProductVariants(full);
    if (!normalized.hasVariants) return null;
    const rows = normalized.rows.filter((row) => Number(row.stock ?? 0) > 0);
    const placeholder = /^(as shown|standard|default|same as picture|same as photo)$/i;
    const designs = normalized.colors
      .filter((item) => rows.some((row) => row.color === item.name))
      .map((item) => ({ name: item.name, imageUrl: item.imageUrl || rows.find((row) => row.color === item.name && row.imageUrl)?.imageUrl || '' }));
    const sizes = normalized.sizes.filter((size) => rows.some((row) => row.size === size) && !placeholder.test(size.trim()));
    return {
      rows,
      designs: designs.length > 1 || (designs.length === 1 && !placeholder.test(designs[0].name.trim())) ? designs : [],
      sizes,
    };
  }, [product, fullById]);

  const sizeContext = product ? `${String(product.category || '')} ${titleOf(product)}` : '';
  const compactSizeOptions = useMemo(
    () => (product ? getCardSizeOptions({ title: titleOf(product), category: String(product.category || ''), availableSizes: (product as unknown as { availableSizes?: unknown }).availableSizes }) : []),
    [product],
  );
  const sizeOptions = variantInfo && variantInfo.sizes.length ? variantInfo.sizes : compactSizeOptions;
  const designOptions = variantInfo?.designs || [];
  const [selectedDesign, setSelectedDesign] = useState('');
  const onlyDesign = designOptions.length === 1 ? designOptions[0].name : '';
  useEffect(() => { setSelectedDesign(onlyDesign); }, [product?.id, onlyDesign]);
  const designImage = designOptions.find((item) => item.name === selectedDesign)?.imageUrl || '';
  // Price of the exact design/size chosen, when the variant carries its own price.
  const variantPrice = useMemo(() => {
    if (!variantInfo || !facts || facts.original > facts.price) return 0;
    const match = variantInfo.rows.find((row) =>
      (!selectedDesign || row.color === selectedDesign) && (!selectedSize || row.size === selectedSize));
    const value = Number(match?.price);
    return (selectedDesign || selectedSize) && Number.isFinite(value) && value > 0 ? value : 0;
  }, [variantInfo, facts, selectedDesign, selectedSize]);

  // New product: a single size is chosen for the customer; several sizes must be picked by hand.
  const onlySize = sizeOptions.length === 1 ? sizeOptions[0] : '';
  // A size tag (e.g. "Size 2.8 ...") is playing: that size is already chosen for every design shown.
  const tagSizeKey = sizeKeyByLabel.get(tag) || '';
  const tagSize = tagSizeKey ? sizeOptions.find((size) => shortCardSize(size) === tagSizeKey) || '' : '';
  useEffect(() => {
    setSelectedSize(tagSize || onlySize);
    setSizeNudge(false);
  }, [product?.id, onlySize, tagSize]);

  // Measure whether the photo can fill the frame with only a small crop; otherwise show it whole.
  const measureFit = useCallback(() => {
    const img = fgRef.current;
    const frameNode = img?.closest('.ph-player__frame') as HTMLElement | null;
    if (!img || !frameNode || !img.naturalWidth || !img.naturalHeight || !frameNode.clientHeight) return;
    const imageRatio = img.naturalWidth / img.naturalHeight;
    const frameRatio = frameNode.clientWidth / frameNode.clientHeight;
    // Never crop: even a "small" cover crop cut the edges of bangles photos. Always show the whole photo.
    void imageRatio; void frameRatio;
    setFitCover(false);
  }, []);
  useEffect(() => { measureFit(); }, [measureFit, fullscreen, frame, product?.id]);
  useEffect(() => {
    window.addEventListener('resize', measureFit);
    return () => window.removeEventListener('resize', measureFit);
  }, [measureFit]);

  useEffect(() => {
    if (!pseudoFs) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [pseudoFs]);

  // ----- cart / order -----------------------------------------------------------
  // The home catalogue is compact (no variant matrix). Before adding, read the live product once so a
  // required size/colour can never be skipped; the chosen size is passed to the cart sheet pre-selected.
  async function startPurchase(mode: 'cart' | 'buy') {
    if (!product || soldOut || busy) return;
    // Never send a customer to the cart with a design or size they did not choose.
    if (designOptions.length > 1 && !selectedDesign) {
      setUserPaused(true);
      setSizeNudge(true);
      flash('Pehle design chunein');
      return;
    }
    if (sizeOptions.length > 1 && !selectedSize) {
      setUserPaused(true);
      setSizeNudge(true);
      flash('Pehle apna size chunein');
      return;
    }
    setBusy(true);
    try {
      const fresh = await getVerifiedDealProduct(product.id);
      // Only enforce when the live product actually lists sizes; compare case-insensitively.
      const liveSizes = getMegaDealAvailableSizes(fresh);
      if (selectedSize && liveSizes.length && !liveSizes.some((size) => size.toLowerCase() === selectedSize.toLowerCase())) {
        flash('Ye size abhi stock mein nahi, doosra size chunein');
        return;
      }
      exitFullscreen();
      if (openVariantModal({ ...fresh, preferredSize: selectedSize || undefined, preferredColor: selectedDesign || undefined } as unknown as VariantModalProduct, mode)) return;
      const price = priceOf(fresh as unknown as Product) || priceOf(product);
      const image = images[0] || '';
      addItem({
        id: `${product.id}:`,
        productId: product.id,
        category: String(product.category || ''),
        name: titleOf(product),
        price,
        originalPrice: originalOf(fresh as unknown as Product) || price,
        image,
        imageUrl: image,
        variant: {},
        ...(product.bogoOffer ? { bogoOffer: product.bogoOffer } : {}),
      });
      if (mode === 'buy') router.push('/checkout');
      else flash('Cart mein add ho gaya');
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Dobara koshish karein');
    } finally {
      setBusy(false);
    }
  }

  function addToCart() { void startPurchase('cart'); }
  function orderNow() { void startPurchase('buy'); }

  function pickSize(size: string) {
    setSelectedSize((current) => (current === size && sizeOptions.length > 1 ? '' : size));
    setSizeNudge(false);
    setUserPaused(true);
  }

  // ----- share ------------------------------------------------------------------
  async function sharePlayer() {
    if (!product) return;
    const url = `${window.location.origin}/?pp=${encodeURIComponent(product.id)}#shop-player`;
    const title = `${titleOf(product)} - PrimeHubMall`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, text: 'PrimeHubMall pe ye dekhein', url });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    if (await copyText(url)) flash('Link copy ho gaya');
    else setCopyFallback(url);
  }

  // Keep the chosen category tag fully visible in the scrolling row (without scrolling the page).
  useEffect(() => {
    const row = rootRef.current?.querySelector('.ph-player__tagscroll') as HTMLElement | null;
    const active = row?.querySelector('[aria-pressed="true"]') as HTMLElement | null;
    if (!row || !active) return;
    const target = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
    row.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  }, [tag, tags.length]);

  // A shared category link (?pc=Glass bangles) opens the player on that category.
  useEffect(() => {
    if (!sharedTag || !tags.length) return;
    const wanted = sharedTag.trim().toLowerCase();
    const match = tags.find((item) => item.label.toLowerCase() === wanted || item.id === sharedTag);
    if (match) selectTag(match.label);
    setSharedTag('');
    // selectTag only sets state; running it once when the categories arrive is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sharedTag, tags]);

  async function shareCategory(label: string) {
    const isAll = label === 'all';
    const url = isAll
      ? `${window.location.origin}/#shop-player`
      : `${window.location.origin}/?pc=${encodeURIComponent(label)}#shop-player`;
    const title = isAll ? 'PrimeHubMall - Saare products' : `${label} - PrimeHubMall`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title, text: `PrimeHubMall pe ${isAll ? 'ye collection' : label} dekhein`, url });
        return;
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
    if (await copyText(url)) flash(`${isAll ? 'Collection' : label} ka link copy ho gaya`);
    else setCopyFallback(url);
  }

  // ----- likes ------------------------------------------------------------------
  useEffect(() => {
    if (!product || engageOff || counts[product.id]) return;
    const id = product.id;
    const controller = new AbortController();
    // Ask only for products that stay on screen (not every quick swipe) to save server calls.
    const timer = window.setTimeout(() => {
      fetch(`/api/player/engage?productId=${encodeURIComponent(id)}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (!data) return;
          if (data.unavailable) { setEngageOff(true); return; }
          setEngageOn(true);
          setCounts((current) => ({ ...current, [id]: { likes: Number(data.likes) || 0, comments: Number(data.comments) || 0 } }));
        })
        .catch(() => undefined);
    }, 1500);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [product, counts, engageOff]);

  function applyLike(id: string, on: boolean) {
    setLiked((current) => {
      const next = new Set(current);
      if (on) next.add(id); else next.delete(id);
      try { localStorage.setItem(LIKED_KEY, JSON.stringify(Array.from(next).slice(-2000))); } catch { /* optional */ }
      return next;
    });
    setCounts((current) => {
      const existing = current[id] || { likes: 0, comments: 0 };
      return { ...current, [id]: { ...existing, likes: Math.max(0, existing.likes + (on ? 1 : -1)) } };
    });
  }

  async function toggleLike() {
    if (!product) return;
    const id = product.id;
    const wasLiked = liked.has(id);
    applyLike(id, !wasLiked);
    try {
      const response = await fetch('/api/player/engage', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: wasLiked ? 'unlike' : 'like', productId: id, deviceId: getDeviceId() }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error('like failed');
      setCounts((current) => ({
        ...current,
        [id]: { likes: Number(data?.likes) || 0, comments: current[id]?.comments || 0 },
      }));
    } catch {
      applyLike(id, wasLiked);
      flash('Like abhi save nahi ho saka');
    }
  }

  // ----- comments ---------------------------------------------------------------
  async function openComments() {
    if (!product) return;
    setCommentsOpen(true);
    setCommentsState('loading');
    setCommentError('');
    setReplyTo(null);
    try {
      const response = await fetch(`/api/player/engage?productId=${encodeURIComponent(product.id)}&list=1`, { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || data?.unavailable) throw new Error('unavailable');
      setComments(Array.isArray(data.list) ? data.list : []);
      setIsAdmin(data.isAdmin === true);
      setCounts((current) => ({ ...current, [product.id]: { likes: Number(data.likes) || 0, comments: Number(data.comments) || 0 } }));
      setCommentsState('idle');
    } catch {
      setComments([]);
      setCommentsState('error');
    }
  }

  async function sendComment() {
    if (!product || sending) return;
    const cleanName = isAdmin ? 'PrimeHub Mall' : name.trim();
    const cleanText = text.trim();
    if (!cleanName || !cleanText) {
      setCommentError('Naam aur comment dono likhein.');
      return;
    }
    setSending(true);
    setCommentError('');
    try {
      const response = await fetch('/api/player/engage', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'comment', productId: product.id, deviceId: getDeviceId(), name: cleanName, text: cleanText, parentId: replyTo?.id || undefined, asAdmin: isAdmin || undefined }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Comment save nahi ho saka.');
      if (!isAdmin) { try { localStorage.setItem(NAME_KEY, cleanName); } catch { /* optional */ } }
      setComments((current) => [data.comment, ...current]);
      setCounts((current) => {
        const existing = current[product.id] || { likes: 0, comments: 0 };
        return { ...current, [product.id]: { ...existing, comments: existing.comments + 1 } };
      });
      setText('');
      setReplyTo(null);
    } catch (error) {
      setCommentError(error instanceof Error ? error.message : 'Comment save nahi ho saka.');
    } finally {
      setSending(false);
    }
  }

  // ----- music ------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch(tracksVersion ? `/api/player/music?v=${tracksVersion}` : '/api/player/music', tracksVersion ? { cache: 'no-store' } : undefined)
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => {
          if (!cancelled && data && Array.isArray(data.tracks)) setTracks(data.tracks);
        })
        .catch(() => undefined);
    }, tracksVersion ? 0 : 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [tracksVersion]);

  // Sound starts by itself (low volume) once the admin has added naats/songs, unless this visitor
  // switched it off before. Naats come first; the visitor can turn the volume up in the Music panel.
  const musicChosen = useRef(false);
  useEffect(() => {
    if (musicChosen.current || !tracks.length) return;
    musicChosen.current = true;
    let saved = '';
    try { saved = window.localStorage.getItem(MUSIC_KEY) || ''; } catch { /* private mode */ }
    if (saved === 'off') return;
    const preferred = saved === 'song' || saved === 'naat' ? saved : '';
    const mode: MusicMode = preferred && tracks.some((track) => track.kind === preferred)
      ? preferred as MusicMode
      : tracks.some((track) => track.kind === 'naat') ? 'naat' : 'song';
    const list = tracks.filter((track) => track.kind === mode);
    setTrackIndex(list.length ? Math.floor(Math.random() * list.length) : 0);
    setMusicMode(mode);
  }, [tracks]);
  // Browsers only allow sound after the first tap; retry then, without any extra button press.
  const [needsTap, setNeedsTap] = useState(false);
  useEffect(() => {
    if (!needsTap) return;
    const unlock = () => {
      setNeedsTap(false);
      const audio = audioRef.current;
      if (audio && audio.src && musicRunningRef.current) void audio.play().catch(() => undefined);
    };
    const events = ['pointerdown', 'touchstart', 'keydown'] as const;
    events.forEach((name) => window.addEventListener(name, unlock, { once: true, capture: true }));
    return () => events.forEach((name) => window.removeEventListener(name, unlock, { capture: true }));
  }, [needsTap]);
  const musicRunningRef = useRef(false);
  useEffect(() => { musicRunningRef.current = musicRunning; }, [musicRunning]);

  const modeTracks = useMemo(
    () => (musicMode === 'off' ? [] : tracks.filter((track) => track.kind === musicMode)),
    [tracks, musicMode],
  );
  const currentTrack = modeTracks.length ? modeTracks[((trackIndex % modeTracks.length) + modeTracks.length) % modeTracks.length] : null;
  const songCount = tracks.filter((track) => track.kind === 'song').length;
  const naatCount = tracks.filter((track) => track.kind === 'naat').length;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    if (!currentTrack) {
      audio.pause();
      return;
    }
    if (audio.dataset.src !== currentTrack.url) {
      audio.dataset.src = currentTrack.url;
      audio.src = currentTrack.url;
    }
    if (musicRunning) {
      audio.play().then(() => { audioErrors.current = 0; setMusicNote(''); setNeedsTap(false); }).catch(() => setNeedsTap(true));
    } else {
      audio.pause();
    }
  }, [currentTrack, musicRunning, volume]);

  function chooseMusic(mode: MusicMode) {
    musicChosen.current = true;
    try { window.localStorage.setItem(MUSIC_KEY, mode); } catch { /* private mode */ }
    setMusicMode(mode);
    setMusicNote('');
    const list = mode === 'off' ? [] : tracks.filter((track) => track.kind === mode);
    setTrackIndex(list.length ? Math.floor(Math.random() * list.length) : 0);
    if (mode === 'off') audioRef.current?.pause();
  }

  const musicOn = musicMode !== 'off' && Boolean(currentTrack);

  const threads = useMemo(() => {
    const tops = comments.filter((comment) => !comment.parentId);
    return tops.map((top) => ({
      top,
      replies: comments
        .filter((comment) => comment.parentId === top.id)
        .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || ''))),
    }));
  }, [comments]);

  // ----- render -----------------------------------------------------------------
  if (!playable.length) return null;

  const paused = !running;
  const priceLabel = variantPrice ? money(variantPrice) : facts && facts.high > facts.low ? `${money(facts.low)} – ${money(facts.high)}` : money(facts?.price || 0);
  const rawCategory = product ? String(product.category || '') : '';
  const categoryLabel = (() => {
    if (!rawCategory) return '';
    const match = categories.find((category) => category.id === rawCategory || String(category.title || category.name || '') === rawCategory);
    const label = match ? String(match.title || match.name || '') : rawCategory;
    // Hide raw database ids (long, no spaces) rather than show them to customers.
    return /^[A-Za-z0-9_-]{16,}$/.test(label) ? '' : label;
  })();
  const photoSrc = designImage || images[frame] || images[0] || '';
  const focusStyle = (() => {
    if (fullscreen || !focusMap || !photoSrc || natural.src !== photoSrc || !natural.w || !natural.h || !frameSize.w || !frameSize.h) return undefined;
    // A malformed box (wrong length, NaN, zero size, outside 0..1) falls back to the whole photo.
    const raw = focusMap[photoPathKey(photoSrc)];
    const valid = Array.isArray(raw) && raw.length === 4 && raw.every((v) => Number.isFinite(v)) && raw[2] > 0.05 && raw[3] > 0.05;
    const bx = valid ? Math.min(Math.max(raw[0], 0), 1) : 0;
    const by = valid ? Math.min(Math.max(raw[1], 0), 1) : 0;
    const [x, y, w, h] = valid ? [bx, by, Math.min(raw[2], 1 - bx), Math.min(raw[3], 1 - by)] : [0, 0, 1, 1];
    const { w: fw, h: fh } = frameSize;
    // The blurred copy of the same photo fills any band that is left. The stored photo is never changed.
    // Owner rule (Dec 17): the WHOLE stored photo is always visible, exactly as uploaded — no zoom, no crop.
    // `contain` is the biggest size at which every edge of the photo still fits inside the frame.
    void w; void h;
    const scale = Math.min(fw / natural.w, fh / natural.h);
    const width = natural.w * scale, height = natural.h * scale;
    // Centre on the product; when the photo is larger than the frame keep it from showing gaps.
    const clamp = (value: number, frameSide: number, size: number) => (size >= frameSide ? Math.min(0, Math.max(frameSide - size, value)) : (frameSide - size) / 2);
    const left = clamp(fw / 2 - (x + w / 2) * width, fw, width);
    const top = clamp(fh / 2 - (y + h / 2) * height, fh, height);
    return { width: `${width}px`, height: `${height}px`, left: `${left}px`, top: `${top}px` };
  })();
  const likeCount = product ? counts[product.id]?.likes ?? 0 : 0;
  const commentCount = product ? counts[product.id]?.comments ?? 0 : 0;
  const isLiked = product ? liked.has(product.id) : false;

  return (
    <section
      ref={rootRef}
      className="ph-player"
      data-paused={paused ? 'true' : 'false'}
      id="shop-player"
      aria-label="PrimeHub shopping player"
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div ref={stageRef} className={`ph-player__stage${pseudoFs ? ' is-pseudo-fs' : ''}`}>
        {product && facts ? (
          <>
            {/* Category tags live in their own strip above the photo so they never cover it. */}
            <div className="ph-player__tagbar">
              <div className="ph-player__tagscroll" role="group" aria-label="Categories">
                <button type="button" className="ph-player__seeall ph-player__seeall--first" aria-expanded={tagsOpen} aria-pressed={tag === 'all'} onClick={() => setTagsOpen((value) => !value)}>
                  {tagsOpen ? 'Close' : 'See all'} <ChevronDown size={14} />
                </button>
                {tags.map((item) => (
                  <button key={item.id} type="button" className="ph-player__tag" aria-pressed={tag === item.label} onClick={() => selectTag(item.label)}>
                    {item.label}
                  </button>
                ))}
              </div>
              {tag !== 'all' && !tagsOpen ? (
                <button type="button" className="ph-player__tagshare" onClick={() => void shareCategory(tag)} aria-label={`${tag} ka link share karein`}>
                  <Link2 size={15} />
                </button>
              ) : null}
            </div>
            {tagsOpen ? (
              <div className="ph-player__tagpanel" role="dialog" aria-label="Saari categories">
                <p className="ph-player__taghint"><Link2 size={13} /> Category chunein, ya link icon se us ka link share/copy karein</p>
                {[{ id: 'all', label: 'all', count: playable.length }, ...tags].map((item) => (
                  <div key={item.id} className="ph-player__tagitem" data-active={tag === item.label ? 'true' : 'false'}>
                    <button type="button" className="ph-player__tagname" aria-pressed={tag === item.label} onClick={() => selectTag(item.label)}>
                      {item.label === 'all' ? 'All' : item.label}
                      <small>{item.count}</small>
                    </button>
                    <button type="button" className="ph-player__taglink" onClick={() => void shareCategory(item.label)} aria-label={`${item.label === 'all' ? 'All' : item.label} ka link share karein`}>
                      <Link2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            ) : null}

            <div ref={frameRef} className="ph-player__frame" style={fullscreen ? undefined : { aspectRatio: String(frameRatio) }}>
            <div className="ph-player__media" aria-hidden={false}>
              {video ? (
                <video
                  key={`${product.id}-${cycle}`}
                  ref={videoRef}
                  className="ph-player__video"
                  src={video}
                  poster={images[0]}
                  muted
                  playsInline
                  preload="metadata"
                  onEnded={goNext}
                  onError={goNext}
                />
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img key={`bg-${product.id}-${cycle}-${frame}`} className="ph-player__bg" src={designImage || images[frame] || images[0]} alt="" aria-hidden="true" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    key={`fg-${product.id}-${cycle}-${frame}`}
                    ref={fgRef}
                    onLoad={(event) => { const el = event.currentTarget; setNatural({ src: el.getAttribute('src') || '', w: el.naturalWidth, h: el.naturalHeight }); measureFit(); }}
                    className={`ph-player__img${focusStyle ? ' is-focus' : fitCover ? ' is-cover' : ''}`}
                    style={focusStyle}
                    src={photoSrc}
                    alt={titleOf(product)}
                    draggable={false}
                  />
                </>
              )}
            </div>

            <div className="ph-player__segments" aria-hidden="true">
              {Array.from({ length: frames }).map((_, segment) => (
                <span key={`${product.id}-${cycle}-${segment}`} className="ph-player__seg">
                  <i
                    className={segment < frame ? 'is-done' : segment === frame ? 'is-active' : ''}
                    style={{ animationDuration: `${video ? VIDEO_MS : FRAME_MS}ms` }}
                    onAnimationEnd={segment === frame ? onSegmentEnd : undefined}
                  />
                </span>
              ))}
            </div>

            <div
              className="ph-player__tap"
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onPointerCancel={() => { swipeRef.current = null; }}
              role="button"
              aria-label={userPaused ? 'Play' : 'Pause'}
            />
            {userPaused ? <div className="ph-player__paused" aria-hidden="true"><Play size={34} fill="currentColor" /></div> : null}

            <div className="ph-player__rail">
              <button type="button" className="ph-player__btn" onClick={goPrev} aria-label="Pichla product"><ChevronLeft size={22} /></button>
              <button type="button" className="ph-player__btn" onClick={goNext} aria-label="Agla product"><ChevronRight size={22} /></button>
              <button type="button" className={`ph-player__btn${musicOn ? ' is-on' : ''}`} onClick={() => setMusicOpen((value) => !value)} aria-label="Music" aria-expanded={musicOpen}>
                <Music2 size={22} />
                <span>{musicMode === 'off' ? 'Sound' : musicMode === 'naat' ? 'Naat' : 'Song'}</span>
              </button>
              <button type="button" className="ph-player__btn" onClick={() => setUserPaused((value) => !value)} aria-label={userPaused ? 'Play' : 'Pause'}>
                {userPaused ? <Play size={22} fill="currentColor" /> : <Pause size={22} fill="currentColor" />}
              </button>
              <button type="button" className="ph-player__btn" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
                {fullscreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </button>
              {adminEditor.enabled ? (
                <button type="button" className={`ph-player__btn ph-player__btn--admin${adminOpen ? ' is-on' : ''}`} onClick={() => setAdminOpen((value) => !value)} aria-label="Admin edit" aria-expanded={adminOpen}>
                  <Pencil size={18} />
                  <span>Edit</span>
                </button>
              ) : null}
            </div>

            {adminEditor.enabled && adminOpen ? (
              <div className="ph-player__panel ph-player__admin" role="dialog" aria-label="Admin tools">
                <div className="ph-player__panelhead">
                  <strong><ShieldCheck size={14} /> Admin</strong>
                  <button type="button" onClick={() => setAdminOpen(false)} aria-label="Band karein"><X size={16} /></button>
                </div>
                <button type="button" className="ph-player__adminbtn" onClick={() => { setAdminOpen(false); exitFullscreen(); adminEditor.open(product as unknown as { id: string; [key: string]: unknown }); }}>
                  <Pencil size={15} /> Ye product edit karein
                  <small>Naam, price, sizes, photos, video</small>
                </button>
                <button type="button" className="ph-player__adminbtn" onClick={() => { setAdminOpen(false); exitFullscreen(); setMusicAdminOpen(true); }}>
                  <Music2 size={15} /> Songs / Naats manage karein
                  <small>Upload, sunein, delete. Comments bhi</small>
                </button>
                <Link href="/admin/player" prefetch={false} target="_blank" className="ph-player__adminlink">Poora Home Player admin kholein</Link>
              </div>
            ) : null}

            <div className="ph-player__stickers">
              <div className="ph-player__stk-top">
                {facts.discount > 0 ? <span className="ph-player__stk ph-player__stk--off">{facts.discount}% OFF</span> : null}
                {product.isFlashSale ? <span className="ph-player__stk ph-player__stk--flash">Flash</span> : null}
                {soldOut ? <span className="ph-player__stk ph-player__stk--out">Stock khatam</span> : facts.stock > 0 && facts.stock <= 5 ? <span className="ph-player__stk ph-player__stk--low">Sirf {facts.stock} bache</span> : null}
              </div>
            </div>

            {showSwipeHint ? (
              <button type="button" className="ph-player__swipehint" onClick={dismissSwipeHint} aria-label="Swipe hint band karein">
                <ChevronLeft size={18} /> Swipe karein, agla product <ChevronRight size={18} />
              </button>
            ) : null}

            {musicOpen ? (
              <div className="ph-player__panel ph-player__music" role="dialog" aria-label="Music">
                <div className="ph-player__panelhead">
                  <strong>Music</strong>
                  <button type="button" onClick={() => setMusicOpen(false)} aria-label="Band karein"><X size={16} /></button>
                </div>
                <div className="ph-player__seg3">
                  <button type="button" aria-pressed={musicMode === 'off'} onClick={() => chooseMusic('off')}>Off</button>
                  <button type="button" aria-pressed={musicMode === 'song'} onClick={() => chooseMusic('song')}>Songs</button>
                  <button type="button" aria-pressed={musicMode === 'naat'} onClick={() => chooseMusic('naat')}>Naats</button>
                </div>
                {!tracks.length ? <p className="ph-player__note">Naats aur songs jald add honge.</p> : null}
                {tracks.length > 0 && musicMode !== 'off' && !modeTracks.length ? (
                  <p className="ph-player__note">{musicMode === 'naat' ? (naatCount ? '' : 'Abhi koi naat add nahi hui.') : (songCount ? '' : 'Abhi koi song add nahi hua.')}</p>
                ) : null}
                {currentTrack ? (
                  <div className="ph-player__now">
                    <span>{currentTrack.title}</span>
                    <button type="button" onClick={() => setTrackIndex((value) => value + 1)} aria-label="Agla track" disabled={modeTracks.length < 2}><SkipForward size={16} /></button>
                  </div>
                ) : null}
                <label className="ph-player__vol">
                  <span>Awaaz</span>
                  <input type="range" min={0} max={100} value={Math.round(volume * 100)} onChange={(event) => setVolume(Number(event.target.value) / 100)} />
                </label>
                {musicNote ? <p className="ph-player__note">{musicNote}</p> : null}
              </div>
            ) : null}

            {commentsOpen ? (
              <div className="ph-player__panel ph-player__comments" role="dialog" aria-label="Comments">
                <div className="ph-player__panelhead">
                  <strong>Comments</strong>
                  <button type="button" onClick={() => setCommentsOpen(false)} aria-label="Band karein"><X size={16} /></button>
                </div>
                <div className="ph-player__commentlist">
                  {commentsState === 'loading' ? <p className="ph-player__note">Load ho rahe hain...</p> : null}
                  {commentsState === 'error' ? <p className="ph-player__note">Comments abhi available nahi hain. Thori der baad try karein.</p> : null}
                  {commentsState === 'idle' && !comments.length ? <p className="ph-player__note">Pehla comment aap karein.</p> : null}
                  {threads.map(({ top, replies }) => (
                    <div key={top.id} className="ph-player__comment">
                      <b>{top.name}</b>{top.isAdmin ? <em className="ph-player__badge"><ShieldCheck size={11} /> Store</em> : null} <small>{timeAgo(top.createdAt)}</small>
                      <p>{top.text}</p>
                      <button type="button" className="ph-player__reply" onClick={() => setReplyTo({ id: top.id, name: top.name })}>Reply{replies.length ? ` (${replies.length})` : ''}</button>
                      {replies.map((reply) => (
                        <div key={reply.id} className="ph-player__sub">
                          <b>{reply.name}</b>{reply.isAdmin ? <em className="ph-player__badge"><ShieldCheck size={11} /> Store</em> : null} <small>{timeAgo(reply.createdAt)}</small>
                          <p>{reply.text}</p>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
                {commentsState !== 'error' ? (
                  <form className="ph-player__form" onSubmit={(event) => { event.preventDefault(); void sendComment(); }}>
                    {replyTo ? (
                      <p className="ph-player__replying">
                        {replyTo.name} ko reply
                        <button type="button" onClick={() => setReplyTo(null)} aria-label="Reply cancel"><X size={13} /></button>
                      </p>
                    ) : null}
                    {isAdmin ? (
                      <p className="ph-player__replying">Aap admin ke taur par jawab de rahe hain</p>
                    ) : (
                      <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder="Aap ka naam" aria-label="Aap ka naam" />
                    )}
                    <div>
                      <input value={text} onChange={(event) => setText(event.target.value)} maxLength={300} placeholder={replyTo ? 'Reply likhein...' : 'Comment likhein...'} aria-label="Comment" />
                      <button type="submit" disabled={sending} aria-label="Bhejein"><Send size={16} /></button>
                    </div>
                    {commentError ? <p className="ph-player__error">{commentError}</p> : null}
                  </form>
                ) : null}
              </div>
            ) : null}

            {toast ? <div className="ph-player__toast" role="status">{toast}</div> : null}
            {copyFallback ? (
              <div className="ph-player__panel ph-player__copybox" role="dialog" aria-label="Link copy karein">
                <div className="ph-player__panelhead">
                  <strong>Link copy karein</strong>
                  <button type="button" onClick={() => setCopyFallback('')} aria-label="Band karein"><X size={16} /></button>
                </div>
                <input readOnly value={copyFallback} onFocus={(event) => event.currentTarget.select()} aria-label="Share link" />
                <p className="ph-player__note">Link ko daba kar rakhein aur Copy chunein.</p>
              </div>
            ) : null}
            </div>

            <div className="ph-player__info">
              <div className="ph-player__head">
                <div className="ph-player__stk-row">
                  <span className="ph-player__stk ph-player__stk--price">{priceLabel}</span>
                  {facts.original > facts.price && facts.high === facts.low ? <span className="ph-player__stk ph-player__stk--was"><s>{money(facts.original)}</s></span> : null}
                  {categoryLabel ? <span className="ph-player__stk ph-player__stk--cat">{categoryLabel}</span> : null}
                </div>
                <Link href={`/product/${encodeURIComponent(product.id)}`} prefetch={false} className="ph-player__title" onClick={exitFullscreen}>
                  {titleOf(product)}
                </Link>
              </div>
              {designOptions.length ? (
                <div className={`ph-player__designs${sizeNudge && designOptions.length > 1 && !selectedDesign ? ' is-nudge' : ''}`}>
                  <div className="ph-player__designrow" role="group" aria-label="Design chunein">
                    <em>Design</em>
                    {designOptions.map((item) => (
                      <button
                        key={item.name}
                        type="button"
                        className="ph-player__design"
                        aria-pressed={selectedDesign === item.name}
                        onClick={() => { setSelectedDesign((current) => (current === item.name && designOptions.length > 1 ? '' : item.name)); setSizeNudge(false); setUserPaused(true); }}
                        title={item.name}
                      >
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.imageUrl} alt="" loading="lazy" />
                        ) : null}
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                  {sizeNudge && designOptions.length > 1 && !selectedDesign ? <p className="ph-player__sizenote is-warn" role="alert">Pehle design chunein</p> : null}
                </div>
              ) : null}
              {sizeOptions.length ? (
                <div className={`ph-player__sizes${sizeNudge && (designOptions.length < 2 || selectedDesign) ? ' is-nudge' : ''}`}>
                  <div className="ph-player__chiprow" role="group" aria-label="Size chunein">
                    <em>{sizeOptions.some(isPackOption) ? 'Pack' : 'Size'}</em>
                    {sizeOptions.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className="ph-player__chip"
                        aria-pressed={selectedSize === size}
                        title={isPackOption(size) ? size : cardSizeDescription(size, sizeContext)}
                        onClick={() => pickSize(size)}
                      >
                        {optionChipLabel(size)}
                      </button>
                    ))}
                  </div>
                  {selectedSize ? <p className="ph-player__sizenote">{isPackOption(selectedSize) ? selectedSize : cardSizeDescription(selectedSize, sizeContext)}</p> : <p className={`ph-player__sizenote ${sizeNudge && (designOptions.length < 2 || selectedDesign) ? 'is-warn' : 'is-hint'}`} role={sizeNudge ? 'alert' : undefined}>{sizeNudge && (designOptions.length < 2 || selectedDesign) ? 'Pehle apna size chunein, phir Add to cart' : 'Size chunein, phir Add to cart'}</p>}
                </div>
              ) : null}

              <div className="ph-player__actions">
                <button type="button" className="ph-player__cta ph-player__cta--cart" onClick={addToCart} disabled={soldOut || busy}>
                  <ShoppingBag size={16} /> Add to cart
                </button>
                <button type="button" className="ph-player__cta ph-player__cta--order" onClick={orderNow} disabled={soldOut || busy}>
                  Order now
                </button>
              </div>
              <div className={`ph-player__social${engageOff || !engageOn ? ' is-lite' : ''}`}>
                {engageOff || !engageOn ? null : (
                  <>
                    <button type="button" className={`ph-player__soc${isLiked ? ' is-on' : ''}`} onClick={toggleLike} aria-pressed={isLiked} aria-label="Like">
                      <Heart size={18} fill={isLiked ? 'currentColor' : 'none'} /> {likeCount > 0 ? <span>{likeCount}</span> : null}
                    </button>
                    <button type="button" className="ph-player__soc" onClick={openComments} aria-label="Comments">
                      <MessageCircle size={18} /> {commentCount > 0 ? <span>{commentCount}</span> : null}
                    </button>
                  </>
                )}
                <button type="button" className="ph-player__soc" onClick={() => void sharePlayer()} aria-label="Share">
                  <Share2 size={18} /> <span>Share</span>
                </button>
                <a
                  className="ph-player__soc ph-player__soc--wa"
                  href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
                    `Assalam o Alaikum! Mujhe ye product chahiye:\n${titleOf(product)}\nPrice: ${priceLabel}${selectedSize ? `\nSize: ${shortCardSize(selectedSize)}` : ''}\n${typeof window !== 'undefined' ? `${window.location.origin}/product/${encodeURIComponent(product.id)}` : ''}`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setUserPaused(true)}
                  aria-label="WhatsApp pe order ya sawal"
                >
                  <WhatsAppIcon size={18} /> <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </>
        ) : (
          <div className="ph-player__skeleton" aria-busy="true" />
        )}
      </div>
      {adminEditor.enabled && musicAdminOpen ? (
        <div className="ph-player-admin-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setMusicAdminOpen(false); setTracksVersion((value) => value + 1); } }}>
          <section className="ph-player-admin-sheet" role="dialog" aria-modal="true" aria-label="Songs aur naats">
            <header>
              <div><small>PrimeHubMall Admin</small><strong>Home Player: Songs / Naats</strong></div>
              <button type="button" onClick={() => { setMusicAdminOpen(false); setTracksVersion((value) => value + 1); }} aria-label="Band karein"><X size={18} /></button>
            </header>
            <PlayerAdminManager />
          </section>
        </div>
      ) : null}
      <audio ref={audioRef} preload="none" onEnded={() => setTrackIndex((value) => value + 1)} onError={() => {
        audioErrors.current += 1;
        setMusicNote('Ye track chal nahi saka.');
        if (modeTracks.length > 1 && audioErrors.current <= modeTracks.length) setTrackIndex((value) => value + 1);
      }} />
    </section>
  );
}

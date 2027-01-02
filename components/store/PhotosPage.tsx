'use client';

import { Music2, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isReturning, useKept } from '@/lib/back';
import { inCategory } from '@/lib/catalog';
import { cardsNow, loadCards } from '@/lib/catalogClient';
import { mixed, similarTo } from '@/lib/pick';
import type { Card } from '@/lib/types';
import { openOrder } from '@/lib/ui';
import DesignNo from './DesignNo';
import { SmallTag } from './DetailTag';
import KindTags, { type Tag } from './KindTags';
import Photo from './Photo';
import { useT } from './Lang';

type Track = { id: string; title: string; url: string };

const PAGE = 30;

/** PrimeHub: nothing but the pictures of every design. A tap opens one large, with its variants, price and cart. */
export default function PhotosPage({ first, tags, total }: { first: Card[]; tags: Tag[]; total: number }) {
  const t = useT();
  const [tag, setTag] = useKept('kind', '');
  const [shown, setShown] = useKept('shown', PAGE);
  const [all, setAll] = useState<Card[] | null>(() => (isReturning() ? cardsNow() : null));
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => { loadCards().then(setAll).catch(() => undefined); }, []);

  const list = useMemo(() => {
    const live = (all ?? first).filter((card) => card.stock > 0);
    // The chosen kind first, then everything else: the pictures never run out.
    if (tag) return [...live.filter((card) => inCategory(card, tag)), ...mixed(live.filter((card) => !inCategory(card, tag)))];
    const head = new Set(first.map((card) => card.id));
    return [...first.filter((card) => card.stock > 0), ...mixed(live.filter((card) => !head.has(card.id)))];
  }, [all, first, tag]);
  const own = tag ? list.filter((card) => inCategory(card, tag)).length : 0;
  const more = shown < list.length;

  useEffect(() => {
    const node = end.current;
    if (!node || !more) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((count) => count + PAGE); }, { rootMargin: '1500px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [more, shown, setShown]);

  const choose = (slug: string) => {
    setTag(slug);
    setShown(PAGE);
    if (window.scrollY > 140) window.scrollTo({ top: 33, behavior: 'instant' });
  };
  const open = (card: Card, photo?: string) => openOrder(card, { photo, among: list });

  return (
    <>
      <h1 className="sr-only">{t('PrimeHub: sab design ki photos')}</h1>
      <div className="sticky top-[60px] z-20 bg-page py-2 md:top-[72px]">
        <div className="mx-auto flex max-w-store items-center gap-2 ps-2 md:px-8">
          <KindTags tags={tags} value={tag} total={total} onChange={choose} keep="photo-kinds" className="flex-1" />
          <MusicButton />
        </div>
      </div>
      <Grid cards={tag ? list.slice(0, Math.min(shown, own)) : list.slice(0, shown)} all={all} onOpen={open} />
      {tag && shown > own && own > 0 && (
        <>
          <h2 className="wrap heading lined mb-5 mt-9">{t('Baqi sab design')}</h2>
          <Grid cards={list.slice(own, shown)} all={all} onOpen={open} />
        </>
      )}
      {more && <div ref={end} className="py-8 text-center text-muted">{t('Aur aa rahi hain...')}</div>}
    </>
  );
}

const ROW = 3;

/**
 * Two columns of pictures, each in its own shape and whole. Under a design with variants stand the
 * pictures of those, and designs like it in what is left of the line, so there is no gap.
 */
function Grid({ cards, all, onOpen }: { cards: Card[]; all: Card[] | null; onOpen: (card: Card, photo?: string) => void }) {
  const t = useT();
  const under = useMemo(() => new Map(cards.flatMap((card) => {
    const more = card.photos?.filter((photo) => photo.url !== card.photo) ?? [];
    if (!more.length) return [];
    const room = Math.ceil(more.length / ROW) * ROW - more.length;
    return [[card.id, { more, like: room && all ? similarTo(all, card, room) : [], rows: Math.ceil(more.length / ROW) }] as const];
  })), [cards, all]);
  return (
    <div className="wall-box mx-2 md:mx-auto md:max-w-store md:px-8">
      <ul className="wall pics">
        {cards.map((card, index) => {
          const small = under.get(card.id);
          return (
            <li key={card.id} style={{ '--ph': Math.round(40 / card.ratio), '--small': small?.rows ?? 0 } as React.CSSProperties}>
              <div className="relative">
                <button type="button" onClick={() => onOpen(card)} aria-label={`${t('Kholein')}: ${t.title(card.title)}`} className="block w-full overflow-hidden rounded-[20px]"><Photo src={card.photo} alt="" ratio={card.ratio} eager={index < 4} /></button>
                <DesignNo id={card.id} />
                <SmallTag card={card} />
              </div>
              {small && (
                <ul aria-label={`${t('Variants')}: ${t.title(card.title)}`} className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {small.more.map((photo, nth) => <li key={photo.url}><button type="button" onClick={() => onOpen(card, photo.url)} aria-label={`${t('Variant {0}', nth + 2)}: ${t.title(card.title)}`} className="block w-full overflow-hidden rounded-[12px] ring-[1.5px] ring-genda"><Photo src={photo.url} alt="" ratio={1} /></button></li>)}
                  {small.like.map((item) => <li key={item.id}><button type="button" onClick={() => onOpen(item)} aria-label={`${t('Milta julta')}: ${t.title(item.title)}`} className="block w-full overflow-hidden rounded-[12px]"><Photo src={item.photo} alt="" ratio={1} /></button></li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Songs and naats from the admin. Silent until the customer asks for them. */
function MusicButton() {
  const t = useT();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    fetch('/api/player/music').then((response) => response.json()).then((data: { tracks: Track[] }) => setTracks(data.tracks ?? [])).catch(() => undefined);
  }, []);
  useEffect(() => {
    const node = audio.current;
    if (!node) return;
    if (playing) node.play().catch(() => setPlaying(false)); else node.pause();
  }, [playing, at]);

  if (!tracks.length) return null;
  return (
    <>
      <audio ref={audio} src={tracks[at].url} preload="none" loop={tracks.length === 1} onEnded={() => setAt((at + 1) % tracks.length)} />
      <button type="button" aria-pressed={playing} aria-label={playing ? t('Awaaz band karein') : `${t('Awaaz chalayein')}: ${tracks[at].title}`} onClick={() => setPlaying(!playing)} className="me-3 grid size-11 shrink-0 place-items-center rounded-full border border-ink/20 bg-white">
        {playing ? <Music2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
      </button>
    </>
  );
}

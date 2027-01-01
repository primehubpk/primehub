'use client';

import { LayoutGrid, Music2, VolumeX } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { inCategory } from '@/lib/catalog';
import { loadCards } from '@/lib/catalogClient';
import { similarTo } from '@/lib/pick';
import type { Card } from '@/lib/types';
import DesignNo from './DesignNo';
import Photo from './Photo';
import Stage from './Stage';

type Tag = { slug: string; label: string; photo: string };
type Props = { first: Card[]; tags: Tag[] };
type Track = { id: string; title: string; url: string };

const PAGE = 30;

/** PrimeHub: nothing but the pictures of every design. A tap opens one with its variants, price and cart. */
export default function PhotosPage(props: Props) {
  return <Suspense fallback={<Grid cards={props.first} />}><Photos {...props} /></Suspense>;
}

function Photos({ first, tags }: Props) {
  const open = useSearchParams().get('d') ?? '';
  const [tag, setTag] = useState('');
  const [all, setAll] = useState<Card[] | null>(null);
  const [shown, setShown] = useState(PAGE);
  const end = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const place = useRef(0);

  useEffect(() => { loadCards().then(setAll).catch(() => undefined); }, []);

  const list = useMemo(() => {
    const live = (all ?? first).filter((card) => card.stock > 0);
    if (tag) {
      // The chosen kind first, then everything else: the pictures never run out.
      return [...live.filter((card) => inCategory(card, tag)), ...live.filter((card) => !inCategory(card, tag))];
    }
    const head = new Set(first.map((card) => card.id));
    return [...first.filter((card) => card.stock > 0), ...live.filter((card) => !head.has(card.id))];
  }, [all, first, tag]);
  const own = tag ? list.filter((card) => inCategory(card, tag)).length : 0;
  const more = shown < list.length;

  useEffect(() => {
    const node = end.current;
    if (!node || !more || open) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown((count) => count + PAGE); }, { rootMargin: '1500px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [more, shown, open]);

  // Opening goes to the top of the design, closing goes back to the same picture.
  useLayoutEffect(() => { window.scrollTo({ top: open ? 0 : place.current, behavior: 'instant' }); }, [open]);

  const show = (card: Card, step = false) => {
    if (!open) place.current = window.scrollY;
    const url = `${window.location.pathname}?d=${encodeURIComponent(card.id)}`;
    if (step) window.history.replaceState(null, '', url); else window.history.pushState(null, '', url);
  };
  const choose = (slug: string) => {
    setTag(slug);
    setShown(PAGE);
    if (window.scrollY > 140) window.scrollTo({ top: 60, behavior: 'instant' });
  };

  const card = open ? (all ?? first).find((item) => item.id === open) : undefined;
  const like = useMemo(() => (card ? similarTo(all ?? first, card, 40) : []), [card, all, first]);
  if (open && (card || !all)) {
    if (!card) return <p className="grid min-h-[70vh] place-items-center text-muted">Khul raha hai...</p>;
    const past = (by: 1 | -1) => { const at = list.findIndex((item) => item.id === card.id); show(list[(at + by + list.length) % list.length], true); };
    return (
      <div className="wrap pb-6 md:pt-8">
        <Stage card={card} like={like.slice(0, 12)} onShow={(next) => show(next, true)} onPast={past} frame={Math.max(0.8, Math.min(1.2, card.ratio))} />
        <h2 className="heading lined mb-5 mt-9">Is se milte julte</h2>
        <Grid cards={like} onOpen={(next) => show(next)} bare />
      </div>
    );
  }

  const button = 'inline-flex h-[52px] shrink-0 items-center overflow-hidden rounded-[17px] text-[.95rem] font-bold';
  return (
    <div ref={top}>
      <h1 className="sr-only">PrimeHub: sab design ki photos</h1>
      <div className="sticky top-[60px] z-20 bg-page/95 py-2 backdrop-blur md:top-[72px]">
        <div className="mx-auto flex max-w-store items-center gap-2 pl-3 md:px-8">
          <button type="button" aria-pressed={!tag} onClick={() => choose('')} className={`${button} gap-2 px-3.5 ${tag ? 'bg-white ring-1 ring-ink/15' : 'bg-night text-genda'}`}><LayoutGrid size={19} aria-hidden="true" /> Sab</button>
          <div role="group" aria-label="Qism" className="no-bar flex flex-1 gap-2 overflow-x-auto pr-3">
            {tags.map((item, index) => (
              <button key={item.slug} type="button" aria-pressed={item.slug === tag} onClick={(event) => { event.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); choose(item.slug); }} className={`${button} pr-4 ${item.slug === tag ? 'bg-night text-white' : ['bg-gulabi-wash', 'bg-mor-wash', 'bg-[#FBEFD9]', 'bg-[#EDE8F3]'][index % 4]}`}>
                <span className="mr-3 block size-[52px] shrink-0 bg-white/60"><Photo src={item.photo} alt="" ratio={1} className="h-full !bg-transparent" /></span>{item.label}
              </button>
            ))}
          </div>
          <MusicButton />
        </div>
      </div>
      <Grid cards={tag ? list.slice(0, Math.min(shown, own)) : list.slice(0, shown)} onOpen={(next) => show(next)} />
      {tag && shown > own && own > 0 && (
        <>
          <h2 className="wrap heading lined mb-5 mt-9">Baqi sab design</h2>
          <Grid cards={list.slice(own, shown)} onOpen={(next) => show(next)} />
        </>
      )}
      {more && <div ref={end} className="py-8 text-center text-muted">Aur aa rahi hain...</div>}
    </div>
  );
}

/** Two columns of pictures, each in its own shape and whole. */
function Grid({ cards, onOpen, bare = false }: { cards: Card[]; onOpen?: (card: Card) => void; bare?: boolean }) {
  return (
    <div className={bare ? 'wall-box' : 'wall-box mx-2 md:mx-auto md:max-w-store md:px-8'}>
      <ul className="wall pics">
        {cards.map((card, index) => (
          <li key={card.id} style={{ '--ph': Math.round(40 / card.ratio) } as React.CSSProperties}>
            <button type="button" onClick={() => onOpen?.(card)} aria-label={`Kholein: ${card.title}`} className="relative block w-full overflow-hidden rounded-[20px]">
              <Photo src={card.photo} alt="" ratio={card.ratio} eager={index < 4} />
              <DesignNo id={card.id} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Songs and naats from the admin. Silent until the customer asks for them. */
function MusicButton() {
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
      <button type="button" aria-pressed={playing} aria-label={playing ? 'Awaaz band karein' : `Awaaz chalayein: ${tracks[at].title}`} onClick={() => setPlaying(!playing)} className="mr-3 grid size-11 shrink-0 place-items-center rounded-full border border-ink/20 bg-white">
        {playing ? <Music2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
      </button>
    </>
  );
}

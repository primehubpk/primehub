'use client';

import Link from 'next/link';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Music2, Share2, ShoppingBag, VolumeX } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { inCategory } from '@/lib/catalog';
import { loadCards } from '@/lib/catalogClient';
import type { Card, Option } from '@/lib/types';
import { addToCart } from '@/lib/ui';
import Heart from './Heart';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import { useChosen } from './useChosen';
import Price from './Price';
import { productPath } from './ProductCard';
import Viewer from './Viewer';

type Track = { id: string; title: string; url: string };

type Props = { first: Card[]; tags: Array<{ slug: string; label: string }> };

/**
 * Watch & Order: one design per screen over the whole phone. Swipe up for the next one. The row under
 * the photo holds its own variants, or designs like it; a tap there changes the picture at once.
 */
export default function Player({ first, tags }: Props) {
  const [tag, setTag] = useState('all');
  const [all, setAll] = useState<Card[] | null>(null);
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  // The first few come with the page; every other design follows by itself.
  useEffect(() => { loadCards().then(setAll).catch(() => undefined); }, []);

  const cards = useMemo(() => {
    const live = (all ?? first).filter((card) => card.stock > 0 && (tag === 'all' || inCategory(card, tag)));
    if (tag !== 'all' || !all) return live;
    // What she saw first stays first, so nothing jumps when the rest arrives.
    const head = new Set(first.map((card) => card.id));
    return [...first.filter((card) => card.stock > 0), ...live.filter((card) => !head.has(card.id))];
  }, [all, first, tag]);

  const go = (index: number, smooth = true) => {
    const node = list.current;
    if (!node || index < 0 || index >= cards.length) return;
    node.scrollTo({ top: index * node.clientHeight, behavior: smooth && Math.abs(index - at) < 3 ? 'smooth' : 'auto' });
  };
  /** Designs of the same kind, starting after this one. */
  const kin = (card: Card) => {
    const same = cards.filter((item) => item.category === card.category);
    const from = same.indexOf(card) + 1;
    return [card, ...same.slice(from), ...same.slice(0, from - 1)].slice(0, 12);
  };
  const choose = (slug: string) => { setTag(slug); setAt(0); };

  const chips = [{ slug: 'all', label: 'See All' }, ...tags];
  const arrow = 'grid size-12 place-items-center rounded-full border border-ink/20 bg-white hover:border-ink disabled:opacity-30';
  return (
    <section aria-label="Watch and Order" className="rod-stage relative flex h-[calc(100dvh-88px)] flex-col pb-[calc(var(--nav-h)+var(--safe-b)+34px)] md:h-[calc(100dvh-104px)] md:pb-0">
      <h1 className="sr-only">Watch &amp; Order: dekhein aur order karein</h1>
      <div className="flex items-center gap-2 py-2 pr-3">
        <div role="group" aria-label="Qism" className="no-bar flex flex-1 gap-2 overflow-x-auto pl-4">
          {chips.map((item) => (
            <button key={item.slug} type="button" aria-pressed={item.slug === tag} onClick={() => choose(item.slug)} className={`chip shrink-0 ${item.slug === tag ? 'border-ink bg-ink text-white' : 'border-ink/15 bg-white hover:border-ink'}`}>{item.label}</button>
          ))}
        </div>
        <MusicButton />
      </div>
      {cards.length === 0
        ? <p className="grid flex-1 place-items-center text-muted">{all ? 'Is qism mein abhi kuch nahi.' : 'Design aa rahe hain...'}</p>
        : (
          <ul key={tag} ref={list} tabIndex={0} aria-label="Design" onScroll={(event) => setAt(Math.round(event.currentTarget.scrollTop / event.currentTarget.clientHeight))} className="no-bar min-h-0 flex-1 [overflow-anchor:none] snap-y snap-mandatory overflow-y-auto overscroll-contain">
            {cards.map((card, index) => (
              <li key={card.id} className="h-full snap-start snap-always">
                {Math.abs(index - at) < 3 && <Slide card={card} eager={index < 2} like={kin(card)} place={`${index + 1} / ${cards.length}`} />}
              </li>
            ))}
          </ul>
        )}
      <div className="absolute right-8 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Pichla design" className={arrow}><ChevronUp aria-hidden="true" /></button>
        <button type="button" onClick={() => go(at + 1)} disabled={at >= cards.length - 1} aria-label="Agla design" className={arrow}><ChevronDown aria-hidden="true" /></button>
      </div>
    </section>
  );
}

type SlideProps = { card: Card; eager: boolean; like: Card[]; place: string };

/** A tap on a design of the same kind shows it right here; a swipe goes on from the same place. */
function Slide({ card, ...rest }: SlideProps) {
  const [shown, setShown] = useState(card);
  return <Design key={shown.id} card={shown} onSwap={setShown} {...rest} />;
}

function Design({ card, eager, like, onSwap, place }: SlideProps & { onSwap: (card: Card) => void }) {
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const [shot, setShot] = useState(0);
  const [viewing, setViewing] = useState(false);
  const shots = card.photos ?? [{ url: card.photo, ratio: card.ratio }];
  const now = shots[shot] ?? shots[0];

  const pick = (next: Option) => {
    setOption(next);
    setMissing(false);
    const index = shots.findIndex((item) => item.url === next.photo);
    if (index >= 0) setShot(index);
  };
  const share = async () => {
    const url = window.location.origin + productPath(card.id);
    try {
      if (navigator.share) await navigator.share({ title: card.title, url });
      else await navigator.clipboard.writeText(url);
    } catch { /* closed by the customer */ }
  };

  const thumb = 'block size-14 overflow-hidden rounded-xl border-2 bg-white';
  const round = 'grid size-11 shrink-0 place-items-center rounded-full border border-ink/20 bg-white';
  return (
    <div className="flex h-full flex-col md:mx-auto md:max-w-5xl md:flex-row md:items-center md:gap-10 md:px-8">
      <div className="relative min-h-0 flex-1 px-3 md:h-[calc(100%-3rem)]">
        <button type="button" onClick={() => setViewing(true)} aria-label={`${card.title}, photo bari karein`} className="fit h-full w-full">
          <Photo src={now.url} alt={card.title} ratio={now.ratio} eager={eager} className="rounded-2xl !bg-transparent" />
        </button>
        {shots.length > 1 && (
          <>
            <button type="button" onClick={() => setShot((shot - 1 + shots.length) % shots.length)} aria-label="Pichli photo" className={`${round} absolute left-4 top-1/2 -translate-y-1/2`}><ChevronLeft size={22} aria-hidden="true" /></button>
            <button type="button" onClick={() => setShot((shot + 1) % shots.length)} aria-label="Agli photo" className={`${round} absolute right-4 top-1/2 -translate-y-1/2`}><ChevronRight size={22} aria-hidden="true" /></button>
          </>
        )}
      </div>
      <div className="px-4 pt-2 md:w-[360px]">
        <ul aria-label="Variants aur isi tarah ke design" className="no-bar -mx-4 flex gap-2 overflow-x-auto px-4">
          {shots.length > 1 && shots.map((item, index) => <li key={item.url} className="shrink-0"><button type="button" aria-label={`Photo ${index + 1}`} aria-pressed={index === shot} onClick={() => setShot(index)} className={`${thumb} ${index === shot ? 'border-mor' : 'border-transparent'}`}><Photo src={item.url} alt="" ratio={1} /></button></li>)}
          {shots.length > 1 && like.length > 1 && <li aria-hidden="true" className="my-1 w-px shrink-0 bg-ink/20" />}
          {like.length > 1 && like.filter((item) => shots.length === 1 || item.id !== card.id).map((item) => <li key={item.id} className="shrink-0"><button type="button" aria-label={item.title} aria-pressed={item.id === card.id} onClick={() => onSwap(item)} className={`${thumb} ${item.id === card.id ? 'border-mor' : 'border-transparent'}`}><Photo src={item.photo} alt="" ratio={1} /></button></li>)}
        </ul>
        <div className="mt-2 flex items-start gap-2.5">
          <div className="min-w-0 flex-1">
            <h2 className="truncate leading-snug text-ink/80"><Link href={productPath(card.id)} prefetch={false}>{card.title}</Link></h2>
            <Price price={option?.price ?? card.price} was={card.was} size="lg" />
          </div>
          <Heart id={card.id} title={card.title} className="border border-ink/20 bg-white" />
          <button type="button" onClick={share} aria-label="Kisi ko bhejein" className={round}><Share2 size={19} aria-hidden="true" /></button>
        </div>
        {card.options.length > 1 && <div className="mt-2"><OptionPicker options={card.options} value={option} missing={missing} compact onChange={pick} /></div>}
        <button type="button" onClick={() => (card.options.length > 1 && !option ? setMissing(true) : addToCart(card, option))} className="btn-main mt-2.5 w-full"><ShoppingBag size={20} aria-hidden="true" /> Add to Cart <span className="sr-only">{place}</span></button>
      </div>
      {viewing && <Viewer title={card.title} photos={shots} start={shot} onClose={() => setViewing(false)} />}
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
      <button type="button" aria-pressed={playing} aria-label={playing ? 'Awaaz band karein' : `Awaaz chalayein: ${tracks[at].title}`} onClick={() => setPlaying(!playing)} className="grid size-11 shrink-0 place-items-center rounded-full border border-ink/20 bg-white">
        {playing ? <Music2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
      </button>
    </>
  );
}

'use client';

import Link from 'next/link';
import { ChevronDown, ChevronUp, Music2, Share2, ShoppingBag, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { StandGroup } from '@/components/stand/Stand';
import type { Card } from '@/lib/types';
import { addToCart } from '@/lib/ui';
import Heart from './Heart';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import { useChosen } from './useChosen';
import Price from './Price';
import { productPath } from './ProductCard';

type Track = { id: string; title: string; url: string };

/** One product per screen. Swipe up for the next; nothing covers the photo. */
export default function Player({ groups }: { groups: StandGroup[] }) {
  const [index, setIndex] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const group = groups[index];

  const step = (by: number) => {
    const node = list.current;
    node?.scrollBy({ top: by * node.clientHeight, behavior: 'smooth' });
  };

  if (!group) return <p className="wrap py-20 text-center text-muted">Abhi kuch dikhane ko nahi. Thori der mein aayein.</p>;
  return (
    <section aria-label="Dekhein" className="on-plum relative flex h-[calc(100dvh-56px)] pb-[calc(var(--nav-h)+var(--safe-b)+10px)] flex-col bg-plum text-white md:h-[calc(100dvh-72px)] md:pb-0">
      <h1 className="sr-only">Dekhein aur chunein</h1>
      <div className="flex items-center gap-2 py-2 pr-2">
        <div role="tablist" aria-label="Kis qism ki" className="no-bar flex flex-1 gap-2 overflow-x-auto pl-4 md:justify-center">
          {groups.map((item, i) => (
            <button key={item.slug} type="button" role="tab" aria-selected={i === index} onClick={() => { setIndex(i); list.current?.scrollTo({ top: 0 }); }} className={`chip shrink-0 ${i === index ? 'border-white bg-white text-plum' : 'border-white/30 text-white'}`}>{item.label}</button>
          ))}
        </div>
        <MusicButton />
      </div>
      <ul ref={list} key={group.slug} tabIndex={0} aria-label={group.label} className="no-bar min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain">
        {group.cards.map((card, i) => <Slide key={card.id} card={card} eager={i < 2} />)}
      </ul>
      <div className="absolute right-8 top-1/2 hidden -translate-y-1/2 flex-col gap-3 md:flex">
        <button type="button" onClick={() => step(-1)} aria-label="Pichli" className="grid size-12 place-items-center rounded-full border border-white/30 hover:bg-white/10"><ChevronUp aria-hidden="true" /></button>
        <button type="button" onClick={() => step(1)} aria-label="Agli" className="grid size-12 place-items-center rounded-full border border-white/30 hover:bg-white/10"><ChevronDown aria-hidden="true" /></button>
      </div>
    </section>
  );
}

function Slide({ card, eager }: { card: Card; eager: boolean }) {
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);

  const share = async () => {
    const url = window.location.origin + productPath(card.id);
    try {
      if (navigator.share) await navigator.share({ title: card.title, url });
      else await navigator.clipboard.writeText(url);
    } catch { /* closed by the customer */ }
  };

  return (
    <li className="flex h-full snap-start snap-always flex-col md:mx-auto md:max-w-5xl md:flex-row md:items-center md:gap-10 md:px-8">
      <Link href={productPath(card.id)} prefetch={false} className="fit mx-3 min-h-0 flex-1 md:my-6 md:h-[calc(100%-3rem)]" aria-label={card.title}>
        <Photo src={option?.photo || card.photo} alt={card.title} ratio={card.ratio} eager={eager} className="rounded-xl !bg-transparent" />
      </Link>
      <div className="px-4 pb-4 pt-3 md:w-[360px]">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="line-clamp-2 leading-snug text-white/90">{card.title}</h2>
            <div className="mt-1"><Price price={option?.price ?? card.price} was={card.was} size="lg" dark /></div>
          </div>
          <Heart id={card.id} title={card.title} className="border border-white/30" />
          <button type="button" onClick={share} aria-label="Kisi ko bhejein" className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30"><Share2 size={19} aria-hidden="true" /></button>
        </div>
        {card.options.length > 1 && <div className="mt-3"><OptionPicker options={card.options} value={option} missing={missing} dark onChange={(next) => { setOption(next); setMissing(false); }} /></div>}
        <button type="button" onClick={() => (card.options.length && !option ? setMissing(true) : addToCart(card, option))} className="btn-rani mt-3 w-full"><ShoppingBag size={20} aria-hidden="true" /> Add to Cart</button>
      </div>
    </li>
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
      <button type="button" aria-pressed={playing} aria-label={playing ? 'Awaaz band karein' : `Awaaz chalayein: ${tracks[at].title}`} onClick={() => setPlaying(!playing)} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/30">
        {playing ? <Music2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
      </button>
    </>
  );
}

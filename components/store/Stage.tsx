'use client';

import { ListChecks, MessageCircleQuestion, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { rupees } from '@/lib/text';
import { plainName } from '@/lib/details';
import type { Card, Option } from '@/lib/types';
import { addToCart, openDesign, useUi } from '@/lib/ui';
import Gallery, { Thumbs, thumb } from './Gallery';
import Heart from './Heart';
import OptionPicker from './OptionPicker';
import Photo from './Photo';
import Price from './Price';
import { productPath } from './ProductCard';
import { useChosen } from './useChosen';

type Props = {
  card: Card;
  /** Designs for the small pictures under this one's own photos. */
  like: Card[];
  onShow: (card: Card) => void;
  onPast?: (by: 1 | -1) => void;
  frame?: number;
  eager?: boolean;
};

/**
 * One design, ready to buy where it stands: whole photo, its variants as small pictures, price,
 * size, details, a question and the cart. Used at the top of the home page and on the photo page.
 */
export default function Stage(props: Props) {
  return <Design key={props.card.id} {...props} />;
}

function Design({ card, like, onShow, onPast, frame = 1, eager = true }: Props) {
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const [at, setAt] = useState(0);
  const photos = card.photos ?? [{ url: card.photo, ratio: card.ratio }];
  const mustPick = card.options.length > 1;

  const choose = (next: Option) => {
    setOption(next);
    setMissing(false);
    const index = photos.findIndex((item) => item.url === next.photo);
    if (index >= 0) setAt(index);
  };
  const price = option?.price ?? card.price;
  const small = 'inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full border border-ink/15 bg-white px-2 text-[.88rem] font-bold hover:border-ink';

  // On a phone the name and price stand right under the photo, before the small pictures, so they are seen without scrolling.
  return (
    <div className="md:grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:grid-rows-[auto_auto_1fr_auto] md:gap-x-12">
      <Gallery id={card.id} title={card.title} photos={photos} at={at} onAt={setAt} onPast={onPast} frame={frame} eager={eager} className="-mx-4 md:col-start-1 md:row-span-3 md:row-start-1 md:mx-0 md:rounded-[28px]" />
      <div className="mt-3 flex items-start gap-2 md:col-start-2 md:row-start-1 md:mt-4">
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-[1.05rem] font-semibold leading-snug md:font-display md:text-4xl md:font-normal"><Link href={productPath(card.id)} prefetch={false}>{plainName(card.title)}</Link></h2>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
            <Price price={price} was={card.was} size="lg" />
            {card.facts.pack && <p className="text-sm font-semibold text-muted">{card.facts.pack}{card.facts.count && ` (${card.facts.count})`}</p>}
          </div>
        </div>
        <Heart id={card.id} title={card.title} className="border border-ink/15 bg-white" />
      </div>
      <div className="mt-3 min-w-0 md:col-start-1 md:row-start-4">
        <Thumbs photos={photos} at={at} onAt={setAt}>
          {like.length > 0 && like.map((item) => (
            <li key={item.id} className="shrink-0"><button type="button" onClick={() => onShow(item)} aria-label={item.title} className={`${thumb} border-transparent hover:border-ink/30`}><Photo src={item.photo} alt="" ratio={1} /></button></li>
          ))}
        </Thumbs>
      </div>
      <div className="md:col-start-2 md:row-start-2">
        {(card.options.length > 1 || card.options[0]?.short) && <div className="mt-3"><OptionPicker options={card.options} value={option} missing={missing} compact onChange={choose} /></div>}
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => openDesign(card, [card, ...like], onShow)} className={small}><ListChecks size={18} aria-hidden="true" className="text-mor" /> Poori details</button>
          <button type="button" onClick={() => useUi.setState({ asking: card })} className={small}><MessageCircleQuestion size={18} aria-hidden="true" className="text-mor" /> Sawal poochein</button>
        </div>
        <button type="button" onClick={() => (mustPick && !option ? setMissing(true) : addToCart(card, option))} className="btn-main mt-2.5 w-full !min-h-[52px] text-[1.05rem]">
          <ShoppingBag size={21} aria-hidden="true" /> Add to Cart <span className="font-semibold tabular-nums">{rupees(price)}</span>
        </button>
      </div>
    </div>
  );
}

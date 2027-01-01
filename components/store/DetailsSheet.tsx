'use client';

import { MessageCircleQuestion, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import { isBangles, plainName } from '@/lib/details';
import { choices } from '@/lib/options';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { addToCart, useUi } from '@/lib/ui';
import Framed from './Framed';
import OptionPicker from './OptionPicker';
import Price from './Price';
import Sheet from './Sheet';
import { useStoreInfo } from './StoreContext';
import { useChosen } from './useChosen';

/** The details card. Mounted once; any "Poori details" button opens it. */
export default function DetailsSheet() {
  const card = useUi((state) => state.details);
  return card ? <Details key={card.id} card={card} /> : null;
}

/** What the shop has written about a design, in the order a buyer asks. */
export function DetailRows({ card }: { card: Card }) {
  const { delivery } = useStoreInfo();
  const { pack, count, box, material, colors, use } = card.facts;
  const dozens = Number(/^(\d+) darjan$/.exec(pack)?.[1]) || 0;
  const designs = choices(card.options).length;
  const sizes = card.options.filter((option, index, all) => option.short && option.stock > 0 && all.findIndex((other) => other.short === option.short) === index);
  const rows: Array<[string, React.ReactNode]> = [
    ['Kitni hain', pack
      ? <><strong>{pack}</strong>{count && ` (${count})`}{dozens > 1 && <span className="block text-sm text-muted">Yani {rupees(card.price / dozens)} fi darjan</span>}</>
      : isBangles(card.category) && <>Tadaad likhi nahi hai. <button type="button" onClick={() => useUi.setState({ asking: card })} className="font-bold text-mor underline underline-offset-4">Pooch lein</button></>],
    ['Box', box],
    ['Kis ki hai', material],
    ['Rang', colors],
    ['Design', designs > 1 ? `${designs} design, photo se chunein` : ''],
    ['Size', sizes.length > 0 && <ul className="space-y-0.5">{sizes.map((option) => <li key={option.short}><strong>{option.short}</strong>{option.hint && `, ${option.hint}`}</li>)}</ul>],
    ['Kab pehnein', use],
    ['Qism', card.category.charAt(0).toUpperCase() + card.category.slice(1)],
    ['Delivery', <>3 se 5 din, cash on delivery.{delivery.freeFrom > 0 && ` ${delivery.freeFrom} cheezon par free.`}</>],
  ];
  return (
    <dl className="divide-y divide-line border-y border-line text-[.95rem]">
      {rows.filter(([, value]) => value).map(([name, value]) => (
        <div key={name} className="grid grid-cols-[92px_1fr] gap-3 py-2.5"><dt className="font-bold">{name}</dt><dd className="text-ink/85">{value}</dd></div>
      ))}
    </dl>
  );
}

function Details({ card }: { card: Card }) {
  const [option, setOption] = useChosen(card.options);
  const [missing, setMissing] = useState(false);
  const photo = (card.photos ?? []).find((item) => item.url === option?.photo) ?? { url: card.photo, ratio: card.ratio };
  const mustPick = card.options.length > 1;
  const price = option?.price ?? card.price;
  return (
    <Sheet
      title="Poori details"
      onClose={() => useUi.setState({ details: null })}
      footer={(
        <div className="flex gap-2">
          <button type="button" onClick={() => useUi.setState({ asking: card })} aria-label="Sawal poochein" className="btn-line !min-h-[52px] shrink-0 !px-4"><MessageCircleQuestion size={22} aria-hidden="true" className="text-mor" /></button>
          <button type="button" disabled={card.stock < 1} className="btn-main !min-h-[52px] min-w-0 flex-1" onClick={() => (mustPick && !option ? setMissing(true) : addToCart(card, option))}>
            <ShoppingBag size={20} aria-hidden="true" /> Add to Cart <span className="font-semibold tabular-nums">{rupees(price)}</span>
          </button>
        </div>
      )}
    >
      <div className="flex gap-4">
        <div className="w-[38%] shrink-0"><Framed src={photo.url} alt={card.title} ratio={photo.ratio} frame={1} eager className="rounded-xl" /></div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug">{plainName(card.title)}</h3>
          <div className="mt-1.5"><Price price={price} was={card.was} size="lg" /></div>
        </div>
      </div>
      {(card.options.length > 1 || card.options[0]?.short) && <div className="mt-4"><OptionPicker options={card.options} value={option} missing={missing} compact onChange={(next) => { setOption(next); setMissing(false); }} /></div>}
      <div className="mt-4"><DetailRows card={card} /></div>
    </Sheet>
  );
}

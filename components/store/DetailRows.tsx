'use client';

import { isBangles } from '@/lib/details';
import { choices } from '@/lib/options';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { useUi } from '@/lib/ui';
import { useStoreInfo } from './StoreContext';

/** What the shop has written about a design, in the order a buyer asks. */
export default function DetailRows({ card }: { card: Card }) {
  const { delivery } = useStoreInfo();
  const { pack, count, box, material, colors, use } = card.facts;
  const dozens = Number(/^(\d+) darjan$/.exec(pack)?.[1]) || 0;
  const designs = choices(card.options).length;
  const sizes = card.options.filter((option, index, all) => option.short && option.stock > 0 && all.findIndex((other) => other.short === option.short) === index);
  const rows: Array<[string, React.ReactNode]> = [
    // What a deal box holds stands above, in words of its own.
    ['Kitni hain', card.box ? '' : pack
      ? <><strong>{pack}</strong>{count && ` (${count})`}{dozens > 1 && <span className="block text-sm text-muted">Yani {rupees(card.price / dozens)} fi darjan</span>}</>
      : isBangles(card.category) && <>Tadaad likhi nahi hai. <button type="button" onClick={() => useUi.setState({ asking: card })} className="-my-2.5 inline-flex min-h-[44px] items-center font-bold text-mor underline underline-offset-4">Pooch lein</button></>],
    ['Box', !card.box && box],
    ['Kis ki hai', material],
    ['Rang', !card.box && colors],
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

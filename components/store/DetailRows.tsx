'use client';

import { MessageCircleQuestion } from 'lucide-react';
import { plainName } from '@/lib/details';
import { choices, hasColours } from '@/lib/options';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { askAbout } from '@/lib/ui';
import { readyQuestions } from './AskSheet';
import { useT } from './Lang';
import { SizeLink, Width } from './SizeGuide';
import { useStoreInfo } from './StoreContext';

/** What the shop has written about a design, in the order a buyer asks. What was never written is simply not there. */
export default function DetailRows({ card }: { card: Card }) {
  const t = useT();
  const { delivery } = useStoreInfo();
  const { pack, count, box, material, colors, use } = card.facts;
  const dozens = Number(/^(\d+) darjan$/.exec(pack)?.[1]) || 0;
  const designs = choices(card.options).length;
  const sizes = card.options.filter((option, index, all) => option.short && option.stock > 0 && all.findIndex((other) => other.short === option.short) === index);
  const worn = !/storage|mehe?ndi/i.test(card.category);
  const rows: Array<[string, React.ReactNode]> = [
    // What a deal box holds stands above, in words of its own.
    ['Kitni hain', !card.box && pack && <><strong>{t(pack)}</strong>{count && ` (${t(count)})`}{dozens > 1 && <span className="block text-sm text-muted">{t('Yani {0} fi darjan', rupees(card.price / dozens))}</span>}</>],
    ['Box', !card.box && t(box)],
    ['Kis ki hai', t(material)],
    ['Rang', !card.box && t(colors)],
    ['Design', designs > 1 ? t(hasColours(card.options) ? '{0} rang, photo se chunein' : '{0} design, photo se chunein', designs) : ''],
    ['Size', sizes.length > 0 && <><ul className="space-y-0.5">{sizes.map((option) => <li key={option.short}><strong>{t(option.short)}</strong>{option.hint && <> · {t(option.hint)}</>}{' '}<span className="text-sm text-muted"><Width size={option.short} /></span></li>)}</ul><SizeLink sizes={sizes.map((option) => option.short)} className="-mb-2 min-h-[40px] text-[.9rem]" /></>],
    ['Kab pehnein', worn && t(use)],
    ['Qism', !material && t(card.category.charAt(0).toUpperCase() + card.category.slice(1))],
    ['Delivery', <>{t('3 se 5 din, cash on delivery.')}{delivery.freeFrom > 0 && ` ${t('{0} cheezon par free.', delivery.freeFrom)}`}</>],
  ];
  return (
    <>
      <dl className="divide-y divide-line border-y border-line text-[.95rem]">
        {rows.filter(([, value]) => value).map(([name, value]) => (
          <div key={name} className="grid grid-cols-[92px_1fr] gap-3 py-2.5"><dt className="font-bold">{t(name)}</dt><dd className="text-ink/85">{value}</dd></div>
        ))}
      </dl>
      <section aria-label={`${t('Koi bhi sawal ho, poochein')}: ${t.title(plainName(card.title))}`} className="my-4 rounded-2xl bg-mor-wash p-4">
        <h3 className="flex items-center gap-2 text-[1.05rem] font-bold leading-tight text-mor-dark"><MessageCircleQuestion size={22} className="shrink-0" aria-hidden="true" />{t('Koi bhi sawal ho, poochein')}</h3>
        <p className="mt-1 text-[.9rem] leading-snug text-ink/80">{t('Hum WhatsApp par jawab dete hain. Sawal dabayein ya apna likhein.')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {readyQuestions(card).slice(0, 3).map((text) => <button key={text} type="button" onClick={() => askAbout(card, t(text))} className="chip !whitespace-normal border-mor/30 bg-white !px-3.5 py-1.5 text-start !text-[.88rem]">{t(text)}</button>)}
          <button type="button" onClick={() => askAbout(card)} className="chip border-mor bg-mor !px-4 !text-[.88rem] text-white">{t('Apna sawal likhein')}</button>
        </div>
      </section>
    </>
  );
}

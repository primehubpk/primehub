'use client';

import { Check } from 'lucide-react';
import { useState } from 'react';
import { useMine } from '@/lib/mine';
import { choices, hasColours } from '@/lib/options';
import type { Option } from '@/lib/types';
import Part from './Part';
import Photo from './Photo';
import { SizeLink, Width } from './SizeGuide';
import { useT } from './Lang';

type Props = {
  options: Option[];
  value: Option | null;
  onChange: (option: Option) => void;
  missing?: boolean;
  /** Leaves the design photos out where the page already shows them. */
  compact?: boolean;
  centred?: boolean;
  /** On the black card. */
  dark?: boolean;
  /** The design to begin with, by its photo. */
  start?: string;
  /** The size that was tapped before this opened. */
  size?: string;
};

/** Design first (with its full photo), then size. Used on the rod, the sheet and the product page. */
export default function OptionPicker({ options, value, onChange, missing = false, compact = false, centred = false, dark = false, start, size = '' }: Props) {
  const t = useT();
  const mySize = useMine((state) => state.size);
  const groups = choices(options);
  // A design with several sizes is only looked at until a size is tapped; the size is never guessed.
  const [looking, setLooking] = useState<string | null>(() => (value ? null : options.find((option) => option.photo === start)?.color ?? null));
  // Where one photo shows the set in several colours, colour and size are both asked for, in any order.
  const colours = hasColours(options);
  const [wanted, setWanted] = useState(size || mySize);
  const current = groups.find((group) => group.color === (looking ?? value?.color)) ?? groups[0];
  if (!current) return null;
  const sizes = current.options;
  const showSizes = sizes.length > 1 || Boolean(sizes[0]?.short);
  const chosen = sizes.find((option) => option === value) ?? null;
  const colour = colours ? looking ?? value?.color ?? '' : current.color;
  const sizeNow = colours ? value?.short ?? (sizes.some((option) => option.short === wanted) ? wanted : '') : '';

  const pickDesign = (group: (typeof groups)[number]) => {
    const same = group.options.find((option) => option.short === (colours ? sizeNow : value?.short) && option.stock > 0);
    const only = group.options.length === 1 ? group.options[0] : null;
    if (same ?? only) { setLooking(null); onChange((same ?? only)!); } else setLooking(group.color);
  };

  return (
    <div className={compact ? `flex flex-wrap items-center gap-x-3 gap-y-2 ${centred ? 'justify-center' : ''}` : 'space-y-3'}>
      {colours && (
        <div role="radiogroup" aria-label={t('Kaun sa rang?')} className="grid basis-full grid-cols-5 gap-1.5">
          {groups.map((group) => {
            const on = group.color === colour;
            return (
              <button key={group.color} type="button" role="radio" aria-checked={on} onClick={() => pickDesign(group)} className={`relative flex flex-col overflow-hidden rounded-[12px] border-2 bg-white p-0.5 text-ink ${on ? (dark ? 'border-genda' : 'border-mor') : missing && !colour ? 'border-gulabi' : 'border-line'}`}>
                {group.spot && <Part photo={group.photo} spot={group.spot} />}
                <span className={`mt-auto grid min-h-[26px] place-items-center text-[.72rem] font-bold leading-[1.1] ${on && !dark ? 'text-mor-dark' : ''}`}>{t(group.label)}</span>
                {on && <span className="absolute end-0.5 top-0.5 grid size-5 place-items-center rounded-full bg-mor text-white"><Check size={13} strokeWidth={3} aria-hidden="true" /></span>}
              </button>
            );
          })}
        </div>
      )}
      {!colours && groups.length > 1 && (
        <div role="radiogroup" aria-label={t('Design')} className={`no-bar flex gap-2 overflow-x-auto ${compact ? 'max-w-full' : '-mx-1 px-1 py-1'}`}>
          {groups.map((group) => (
            <button
              key={group.color}
              type="button"
              role="radio"
              aria-checked={group === current}
              onClick={() => pickDesign(group)}
              className={`${compact ? 'min-h-[44px] min-w-[60px] px-1.5' : 'w-[76px]'} shrink-0 overflow-hidden rounded-lg border-2 bg-white text-ink ${group === current ? (dark ? 'border-genda !bg-genda' : 'border-mor') : 'border-line'}`}
            >
              {group.photo && !compact && <Photo src={group.photo} alt="" className="!aspect-square" />}
              <span className="block truncate px-1 py-1 text-xs font-semibold">{t(group.label)}</span>
            </button>
          ))}
        </div>
      )}
      {showSizes && dark && <SizeLink sizes={sizes.map((option) => option.short)} className="-mb-2 min-h-[32px] basis-full justify-center text-[.84rem] !text-genda" />}
      {showSizes && (
        <div role="radiogroup" aria-label={t('Size')} className={`flex flex-wrap gap-2 ${centred ? 'justify-center' : ''}`}>
          {sizes.map((option) => {
            const active = colours ? option.short === sizeNow : option === value;
            const gone = option.stock < 1;
            return (
              <button
                key={option.size}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={[`${t('Size')} ${t(option.short)}`, option.hint && t(option.hint), gone && t('khatam')].filter(Boolean).join(', ')}
                disabled={gone}
                onClick={() => { if (colours && !colour) { setWanted(option.short); return; } setLooking(null); onChange(option); }}
                className={`chip min-w-[52px] ${active
                  ? dark ? 'border-genda bg-genda text-ink' : 'border-mor bg-mor text-white'
                  : gone
                    ? `border-line line-through opacity-60 ${dark ? 'text-white' : 'text-muted'}`
                    : `bg-white text-ink hover:border-ink ${missing && !sizeNow ? 'border-gulabi' : 'border-ink/20'}`}`}
              >
                {t(option.short)}
              </button>
            );
          })}
          <p aria-live="polite" className={`${centred ? 'text-center' : ''} basis-full text-sm leading-tight empty:sr-only ${missing ? `font-bold ${dark ? 'text-genda' : 'text-gulabi-dark'}` : dark ? 'text-white/75' : 'text-muted'}`}>
            {missing ? t(colours && !colour ? 'Pehle rang chunein' : 'Pehle size chunein') : chosen?.hint ? <><strong>{chosen.short}</strong> · {[chosen.short === mySize && t('Aap ka size'), t(chosen.hint)].filter(Boolean).join('. ')} <Width size={chosen.short} /></> : null}
          </p>
        </div>
      )}
    </div>
  );
}

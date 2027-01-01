'use client';

import { useState } from 'react';
import { useMine } from '@/lib/mine';
import { choices } from '@/lib/options';
import type { Option } from '@/lib/types';
import Photo from './Photo';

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
};

/** Design first (with its full photo), then size. Used on the rod, the sheet and the product page. */
export default function OptionPicker({ options, value, onChange, missing = false, compact = false, centred = false, dark = false, start }: Props) {
  const mySize = useMine((state) => state.size);
  const groups = choices(options);
  // A design with several sizes is only looked at until a size is tapped; the size is never guessed.
  const [looking, setLooking] = useState<string | null>(() => (value ? null : options.find((option) => option.photo === start)?.color ?? null));
  const current = groups.find((group) => group.color === (looking ?? value?.color)) ?? groups[0];
  if (!current) return null;
  const sizes = current.options;
  const showSizes = sizes.length > 1 || Boolean(sizes[0]?.short);
  const chosen = sizes.find((option) => option === value) ?? null;

  const pickDesign = (group: (typeof groups)[number]) => {
    const same = group.options.find((option) => option.short === value?.short && option.stock > 0);
    const only = group.options.length === 1 ? group.options[0] : null;
    if (same ?? only) { setLooking(null); onChange((same ?? only)!); } else setLooking(group.color);
  };

  return (
    <div className={compact ? `flex flex-wrap items-center gap-x-3 gap-y-2 ${centred ? 'justify-center' : ''}` : 'space-y-3'}>
      {groups.length > 1 && (
        <div role="radiogroup" aria-label="Design" className={`no-bar flex gap-2 overflow-x-auto ${compact ? 'max-w-full' : '-mx-1 px-1 py-1'}`}>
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
              <span className="block truncate px-1 py-1 text-xs font-semibold">{group.label}</span>
            </button>
          ))}
        </div>
      )}
      {showSizes && (
        <div role="radiogroup" aria-label="Size" className={`flex flex-wrap gap-2 ${centred ? 'justify-center' : ''}`}>
          {sizes.map((option) => {
            const active = option === value;
            const gone = option.stock < 1;
            return (
              <button
                key={option.size}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={`Size ${option.short}${option.hint ? `, ${option.hint}` : ''}${gone ? ', khatam' : ''}`}
                disabled={gone}
                onClick={() => { setLooking(null); onChange(option); }}
                className={`chip min-w-[52px] ${active
                  ? dark ? 'border-genda bg-genda text-ink' : 'border-mor bg-mor text-white'
                  : gone
                    ? `border-line line-through opacity-60 ${dark ? 'text-white' : 'text-muted'}`
                    : `bg-white text-ink hover:border-ink ${missing ? 'border-gulabi' : 'border-ink/20'}`}`}
              >
                {option.short}
              </button>
            );
          })}
          <p aria-live="polite" className={`${compact && !missing ? 'sr-only' : 'min-w-[84px]'} ${centred ? 'basis-full text-center' : 'flex-1'} self-center text-sm leading-tight ${missing ? `font-bold ${dark ? 'text-genda' : 'text-gulabi-dark'}` : dark ? 'text-white/75' : 'text-muted'}`}>
            {missing ? 'Pehle size chunein' : chosen ? [chosen.short === mySize && 'Aap ka size', chosen.hint].filter(Boolean).join('. ') : ''}
          </p>
        </div>
      )}
    </div>
  );
}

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
  /** Light text for the dark stand on the home page. */
  dark?: boolean;
  missing?: boolean;
};

/** Design first (with its full photo), then size. Used on the stand, the sheet and the product page. */
export default function OptionPicker({ options, value, onChange, dark = false, missing = false }: Props) {
  const mySize = useMine((state) => state.size);
  const groups = choices(options);
  // A design with several sizes is only looked at until a size is tapped; the size is never guessed.
  const [looking, setLooking] = useState<string | null>(null);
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
    <div className="space-y-3">
      {groups.length > 1 && (
        <div role="radiogroup" aria-label="Design" className="no-bar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
          {groups.map((group) => (
            <button
              key={group.color}
              type="button"
              role="radio"
              aria-checked={group === current}
              onClick={() => pickDesign(group)}
              className={`w-[76px] shrink-0 overflow-hidden rounded-lg border-2 bg-white text-ink ${group === current ? 'border-rani' : 'border-line'}`}
            >
              {group.photo && <Photo src={group.photo} alt="" className="!aspect-square" />}
              <span className="block truncate px-1 py-1 text-xs font-semibold">{group.label}</span>
            </button>
          ))}
        </div>
      )}
      {showSizes && (
        <div role="radiogroup" aria-label="Size" className="flex flex-wrap gap-2">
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
                  ? 'border-rani bg-rani text-white'
                  : gone
                    ? 'border-line text-muted line-through opacity-60'
                    : dark
                      ? `bg-white/10 text-white hover:bg-white/20 ${missing ? 'border-gold' : 'border-white/35'}`
                      : `bg-white text-ink hover:border-ink ${missing ? 'border-rani' : 'border-ink/25'}`}`}
              >
                {option.short}
              </button>
            );
          })}
          <p aria-live="polite" className={`min-w-[84px] flex-1 self-center text-sm leading-tight ${missing ? (dark ? 'font-bold text-gold' : 'font-bold text-rani') : dark ? 'text-white/75' : 'text-muted'}`}>
            {missing ? 'Pehle size chunein' : chosen ? [chosen.short === mySize && 'Aap ka size', chosen.hint].filter(Boolean).join('. ') : 'Size chunein'}
          </p>
        </div>
      )}
    </div>
  );
}

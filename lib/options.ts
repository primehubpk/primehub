import type { Option } from './types';

/** "As shown", "Mix" and the like are not a choice, so the customer never sees them as one. */
export function colorLabel(color: string) {
  const text = color.trim();
  if (/^(as shown|mix|multi\s?colou?r|deal box|)$/i.test(text)) return '';
  const numbered = /^as shown (\d+)$/i.exec(text);
  return numbered ? `Design ${numbered[1]}` : text;
}

export type Choice = { color: string; label: string; photo: string; spot?: Option['spot']; options: Option[] };

/** Groups the options as design first, then size. */
export function choices(options: Option[]): Choice[] {
  const groups = new Map<string, Choice>();
  for (const option of options) {
    const group = groups.get(option.color);
    if (group) group.options.push(option);
    else groups.set(option.color, { color: option.color, label: colorLabel(option.color), photo: option.photo, spot: option.spot, options: [option] });
  }
  const list = [...groups.values()];
  return list.map((choice, index) => ({
    ...choice,
    label: choice.label || (list.length > 1 ? `Design ${index + 1}` : ''),
  }));
}

/** The colour is asked for, never guessed, where one photo shows them all. */
export const hasColours = (options: Option[]) => Boolean(options[0]?.spot);

/**
 * What is already chosen when a product opens: the only option, the first design when each design
 * has just one size, or the size the customer saved as her own. Otherwise nothing is guessed.
 */
export function firstOption(options: Option[], mySize = ''): Option | null {
  if (hasColours(options)) return null;
  if (options.length === 1) return options[0];
  const mine = options.filter((option) => option.short === mySize && option.stock > 0);
  if (mySize && mine.length === 1) return mine[0];
  return choices(options).every((choice) => choice.options.length === 1) ? options.find((option) => option.stock > 0) ?? null : null;
}

/** What the button says while something still has to be chosen; empty when there is nothing to choose. */
export function askFor(options: Option[]) {
  if (options.length < 2) return '';
  if (hasColours(options)) return 'Rang chunein';
  const sizes = new Set(options.map((option) => option.short).filter(Boolean));
  return sizes.size > 1 ? 'Select size' : 'Select design';
}

/** The heading over the choices. */
export function titleFor(options: Option[]) {
  if (options.length < 2) return 'Size';
  if (hasColours(options)) return 'Rang aur size chunein';
  if (new Set(options.map((option) => option.short).filter(Boolean)).size < 2) return 'Design chunein';
  return new Set(options.map((option) => option.color)).size > 1 ? 'Design aur size chunein' : 'Size chunein';
}

/** Where an order box begins: on the variant whose photo was tapped, and with the size that was tapped. */
export function startOption(options: Option[], from: { photo?: string; size?: string }, mySize: string): Option | null {
  if (hasColours(options)) return null;
  const live = options.filter((option) => option.stock > 0);
  const shown = live.filter((option) => option.photo === from.photo);
  const near = shown.length && shown.length < live.length ? shown : live;
  const same = from.size && (near.find((option) => option.short === from.size) ?? live.find((option) => option.short === from.size));
  if (same) return same;
  return near.length === 1 ? near[0] : near.find((option) => mySize && option.short === mySize) ?? firstOption(options, mySize);
}

export function noteFor(options: Option[], option: Option | null) {
  if (!option) return '';
  const label = choices(options).find((choice) => choice.color === option.color)?.label ?? '';
  const size = /^[\d.]+$/.test(option.short) ? `Size ${option.short}` : option.short;
  return [label, size].filter(Boolean).join(', ');
}

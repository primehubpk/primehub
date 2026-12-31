import type { Option } from './types';

/** "As shown", "Mix" and the like are not a choice, so the customer never sees them as one. */
export function colorLabel(color: string) {
  const text = color.trim();
  if (/^(as shown|mix|multi\s?colou?r|deal box|)$/i.test(text)) return '';
  const numbered = /^as shown (\d+)$/i.exec(text);
  return numbered ? `Design ${numbered[1]}` : text;
}

export type Choice = { color: string; label: string; photo: string; options: Option[] };

/** Groups the options as design first, then size. */
export function choices(options: Option[]): Choice[] {
  const groups = new Map<string, Choice>();
  for (const option of options) {
    const group = groups.get(option.color);
    if (group) group.options.push(option);
    else groups.set(option.color, { color: option.color, label: colorLabel(option.color), photo: option.photo, options: [option] });
  }
  const list = [...groups.values()];
  return list.map((choice, index) => ({
    ...choice,
    label: choice.label || (list.length > 1 ? `Design ${index + 1}` : ''),
  }));
}

/**
 * What is already chosen when a product opens: the only option, the first design when each design
 * has just one size, or the size the customer saved as her own. Otherwise nothing is guessed.
 */
export function firstOption(options: Option[], mySize = ''): Option | null {
  if (options.length === 1) return options[0];
  const mine = options.filter((option) => option.short === mySize && option.stock > 0);
  if (mySize && mine.length === 1) return mine[0];
  return choices(options).every((choice) => choice.options.length === 1) ? options.find((option) => option.stock > 0) ?? null : null;
}

export function noteFor(options: Option[], option: Option | null) {
  if (!option) return '';
  const label = choices(options).find((choice) => choice.color === option.color)?.label ?? '';
  const size = /^[\d.]+$/.test(option.short) ? `Size ${option.short}` : option.short;
  return [label, size].filter(Boolean).join(', ');
}

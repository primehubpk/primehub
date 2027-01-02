/**
 * Stored size labels were typed by hand over the years ("2.6 regular Sawa2",
 * "12 number — 5–8 year baby"). Customers get one short chip and one plain hint.
 */
export type SizeInfo = { short: string; hint: string; order: number };

const KNOWN: Record<string, { hint: string; order: number }> = {
  '2.2': { hint: 'Chota haath, ya 10 se 13 saal ki bachi', order: 4 },
  '2.4': { hint: 'Patla haath', order: 5 },
  '2.6': { hint: 'Aam size', order: 6 },
  '2.8': { hint: 'Bhara haath', order: 7 },
  '8': { hint: 'Bachi 1 se 2 saal', order: 1 },
  '10': { hint: 'Bachi 2 se 5 saal', order: 2 },
  '12': { hint: 'Bachi 5 se 8 saal', order: 3 },
};

/** What the same size is called in the bazaar; only the size guide says it. */
export const BAZAAR: Record<string, string> = { '2.4': 'ponay 2', '2.6': 'sawa 2', '2.8': 'dhai' };
/** Inner width as it is read off a ruler. His other shop shows the same. */
export const INCHES: Record<string, string> = { '2.2': '2⅛', '2.4': '2¼', '2.6': '2⅜', '2.8': '2½' };

/** Inner width of each bangle in millimetres. Sizes are inches and sixteenths: 2.6 is 2 6/16", kids 8 is 1 8/16". */
export const WIDTH_MM: Record<string, number> = { '8': 38.1, '10': 41.3, '12': 44.5, '2.2': 54, '2.4': 57.2, '2.6': 60.3, '2.8': 63.5 };

export const LADIES_SIZES = ['2.2', '2.4', '2.6', '2.8'];
export const KIDS_SIZES = ['8', '10', '12'];
export const ALL_SIZES = [...KIDS_SIZES, ...LADIES_SIZES];

export function sizeInfo(label: string): SizeInfo {
  const text = label.trim();
  if (!text) return { short: '', hint: '', order: 0 };
  const ladies = /^2\.([2468])(?!\d)/.exec(text);
  if (ladies) return known(`2.${ladies[1]}`);
  if (/^mix size/i.test(text)) return { short: 'Mix 8-10-12', hint: 'Teeno bachi size ek box mein', order: 20 };
  const kids = /^(8|10|12)\s*(?:number|no\b|$)/i.exec(text);
  if (kids) return known(kids[1]);
  // "One pair" was typed on necklaces too, so it is no size a customer could choose. The order keeps the word.
  if (/^one pair/i.test(text)) return { short: '', hint: '', order: 21 };
  if (/openable|adjustable/i.test(text)) return { short: 'Free size', hint: 'Khul jata hai, har haath par', order: 22 };
  const pieces = /(\d+)\s*pieces/i.exec(text);
  if (pieces) return { short: `${pieces[1]} pieces`, hint: '', order: 23 };
  return { short: text.length > 16 ? `${text.slice(0, 15)}…` : text, hint: text.length > 16 ? text : '', order: 30 };
}

function known(short: string): SizeInfo {
  return { short, ...KNOWN[short] };
}

export function sizeOrder(short: string) {
  return KNOWN[short]?.order ?? 30;
}

/** "Size 2.2 se 2.8", or the one size there is. */
export const isBangleSize = (short: string) => short in KNOWN;

const span = (sizes: string[]) => (!sizes.length ? '' : sizes.length === 1 ? (/^[\d.]+$/.test(sizes[0]) ? `Size ${sizes[0]}` : sizes[0]) : `Size ${sizes[0]} se ${sizes[sizes.length - 1]}`);
/** A box in kids and in ladies sizes says both: "Size 2.2 se 2.8, bachi 8 se 12". */
export function sizeSpan(sizes: string[]) {
  const kids = sizes.filter((size) => KIDS_SIZES.includes(size)), rest = sizes.filter((size) => !KIDS_SIZES.includes(size));
  return kids.length && rest.length ? `${span(rest)}, ${span(kids).replace('Size', 'bachi')}` : span(sizes);
}

/** Full labels the shop has always stored for each size; new products use the same words. */
export const SIZE_LABELS: Record<string, string> = {
  '2.2': '2.2 - Small inch (Bareek hand / 10-13 year baby girl)',
  '2.4': '2.4 - Ponay 2 / Apda 2 size',
  '2.6': '2.6 - Sawa 2 (Regular standard size)',
  '2.8': '2.8 - Large (Dhai size / Healthy hand)',
  '8': '8 number — 1–2 year baby, normal hand',
  '10': '10 number — 2–5 year baby, normal hand',
  '12': '12 number — 5–8 year baby, normal hand',
};

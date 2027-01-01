import { inCategory } from './catalog';
import type { Card } from './types';

/**
 * Bangles that hang on the rod at the top of the home page. Each one is a real product: its
 * design and colour were unrolled from that product's own photo into /rod/<art>.webp, so the
 * bangle that turns is the bangle in the photo.
 */
export type RodShape = {
  art: string;
  /** How it hangs: rings side by side on a hanger, or a tall roll on a cord. */
  hang: 'side' | 'roll';
  /** Length along the stack divided by the diameter of the ring. */
  ratio: number;
  /** How often the strip repeats around the ring. */
  tiles: number;
  /** Where the strip starts, in degrees from the front. */
  from: number;
  /** Bangles in the stack, for its wavy outline. 0 leaves it straight. */
  rings: number;
  /** Separate bangles with a gap between them: where each starts and ends along the stack. */
  bands?: Array<[number, number]>;
  /** Plain colour of the inside. */
  inside: [number, number, number];
  /** A tassel under the ring: picture shape (width / height), width against the stack, and whether it turns along with it. */
  tail?: { ratio: number; width: number; turns: boolean };
};

const GOLD: RodShape['inside'] = [0.84, 0.63, 0.26];
const SILVER: RodShape['inside'] = [0.76, 0.75, 0.73];

const SHAPES: Array<RodShape & { id: string; name: string }> = [
  { id: 'glXie0rmjiLZOxYWEuTF', name: 'Rang birangi choorian, moti karay', art: '108', hang: 'roll', ratio: 1.317, tiles: 6, from: 0, rings: 0, inside: GOLD },
  { id: 'TtZ8Zka8RJVCrADlTudg', name: 'Sunehri dana choori', art: '147', hang: 'side', ratio: 0.345, tiles: 4, from: -45, rings: 12, inside: GOLD },
  { id: 'dNszcrOjcvEOtwHdsjKg', name: 'Dulhan karay, latkan ke sath', art: '106', hang: 'side', ratio: 1.847, tiles: 4, from: -45, rings: 0, inside: [0.5, 0.12, 0.14], tail: { ratio: 680 / 468, width: 1.25, turns: true } },
  { id: 'ph-new-20261124-silver-crystal-6', name: 'Nageena choori, 6 ka set', art: '130', hang: 'side', ratio: 0.55, tiles: 6, from: -45, rings: 1, bands: [[0, 0.129], [0.2034, 0.3125], [0.3762, 0.4939], [0.5617, 0.6811], [0.7249, 0.8489], [0.8939, 1]], inside: [0.66, 0.53, 0.34] },
  { id: 'djYHWgz8P6Xkn3IdEDOl', name: 'Satrangi bareek choori', art: '110', hang: 'roll', ratio: 1.742, tiles: 4, from: -45, rings: 0, inside: GOLD },
  { id: 'XNhpbOMlRWjDLz6FuJHL', name: 'Silver jhumki kangan', art: '73', hang: 'side', ratio: 0.419, tiles: 4, from: -45, rings: 4, inside: SILVER, tail: { ratio: 230 / 236, width: 1.55, turns: false } },
  { id: 'R1PHiMZAsq8OTi0qXEjb', name: 'Laal chamakti choori', art: '56', hang: 'roll', ratio: 2.05, tiles: 4, from: -45, rings: 0, inside: [0.72, 0.1, 0.1] },
  { id: 'ZkazUCl8MyS3i8iUscON', name: 'Moti aur kundan kangan', art: '90', hang: 'side', ratio: 0.44, tiles: 4, from: -45, rings: 4, inside: GOLD },
  { id: 'Ww77GecBmgkusnRBuM1v', name: 'Marble glass karay', art: '43', hang: 'roll', ratio: 2.05, tiles: 4, from: -45, rings: 20, inside: [0.5, 0.45, 0.45] },
  { id: '31c4rkXI15JcUBr5HtiE', name: 'Laal dulhan set, patti latkan', art: '100', hang: 'side', ratio: 2.357, tiles: 4, from: -45, rings: 0, inside: [0.55, 0.08, 0.1], tail: { ratio: 715 / 338, width: 1.27, turns: true } },
  { id: 'pThZUxCDJkz7SpYNw89N', name: 'Rose gold sheesha choori', art: '114', hang: 'side', ratio: 1.708, tiles: 4, from: -45, rings: 10, bands: [[0, 0.458], [0.538, 0.988]], inside: [0.74, 0.5, 0.3] },
  { id: 'B1fIdZeeKTqa6fGyR2LI', name: 'Safaid moti choori', art: '120', hang: 'roll', ratio: 1.311, tiles: 6, from: -58, rings: 12, inside: GOLD },
  { id: '7QCwobQIZPGRXVa26MhY', name: 'Bachon ke rangeen karay', art: '60', hang: 'roll', ratio: 2.4, tiles: 4, from: -45, rings: 24, inside: [0.5, 0.2, 0.1] },
];

/** One thing on the rod: a bangle that turns, or the whole photo of a product that has none. */
export type RodItem = { card: Card; name: string; shape?: RodShape };

/** Only what can really be bought now hangs on the rod. */
export function rodItems(cards: Card[]): Array<RodItem & { shape: RodShape }> {
  const byId = new Map(cards.map((card) => [card.id, card]));
  return SHAPES.flatMap(({ id, name, ...shape }) => {
    const card = byId.get(id);
    return card && card.stock > 0 ? [{ card, name, shape }] : [];
  });
}

/** Every product of one kind for the rod; the turning bangles come first. */
export function rodOf(cards: Card[], turning: RodItem[], slug: string): RodItem[] {
  const own = cards.filter((card) => card.stock > 0 && (slug === 'all' || inCategory(card, slug)));
  const ids = new Set(own.map((card) => card.id));
  const first = turning.filter((item) => ids.has(item.card.id));
  const done = new Set(first.map((item) => item.card.id));
  return [...first, ...own.filter((card) => !done.has(card.id)).map((card) => ({ card, name: card.title }))];
}

import { inCategory } from './catalog';
import type { RodItem } from './rod';
import type { Card, Category } from './types';

/** Shorter names for buttons; the full category name stays everywhere else. */
const SHORT: Record<string, string> = {
  'glass-bangles': 'Glass', 'metal-bangles': 'Metal', 'jewellery-collection': 'Jewellery',
  'kids-metal-bangles': 'Bachi metal', 'kids-bangles': 'Bachi', 'stainless-steel-bangles': 'Steel', 'ph-metal-deals': 'Metal box',
  'plastic-deal-box': 'Plastic box', 'bridal-collection': 'Dulhan', 'bridal-mehendi': 'Mehndi',
};
export const shortName = (category: Category) => SHORT[category.slug] ?? category.title;

export const mainCategories = (categories: Category[]) =>
  categories.filter((category) => category.count > 0 && !category.hidden).sort((a, b) => b.count - a.count);

/** One good product of each kind in turn, deals first, so the first look shows the whole range. */
export function bestMix(cards: Card[], categories: Category[], size: number) {
  const lists = mainCategories(categories).slice(0, 8).map((category) =>
    cards.filter((card) => card.stock > 0 && inCategory(card, category.slug)).sort((a, b) => Number(b.deal) - Number(a.deal)));
  const mix: Card[] = [];
  for (let round = 0; mix.length < size && round < size; round += 1) {
    for (const list of lists) if (list[round] && mix.length < size) mix.push(list[round]);
  }
  return mix;
}

/** What shows a kind at a glance: its cut-out bangles first, otherwise whole photos of its own products. */
export type Cover = { category: Category; cutouts: string[]; photos: Card[]; from: number };

export function coversOf(cards: Card[], categories: Category[], hanging: RodItem[]): Cover[] {
  return mainCategories(categories).flatMap((category) => {
    const own = cards.filter((card) => card.stock > 0 && inCategory(card, category.slug));
    if (!own.length) return [];
    const cutouts = hanging.flatMap(({ card, shape }) => (shape && inCategory(card, category.slug) ? [shape.art] : []));
    const chosen = category.photo ? [{ ...own[0], id: category.id, photo: category.photo, ratio: 1 }] : [];
    // Two different shapes of photo side by side look restless, so near-square ones go first.
    const even = [...own].sort((a, b) => Math.abs(Math.log(a.ratio)) - Math.abs(Math.log(b.ratio)));
    return [{ category, cutouts: category.photo ? [] : cutouts, photos: [...chosen, ...even].slice(0, 2), from: Math.min(...own.map((card) => card.price)) }];
  });
}

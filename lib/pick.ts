import { inCategory } from './catalog';
import type { RodItem } from './rod';
import type { Card, Category } from './types';

/** Shorter names for buttons; the full category name stays everywhere else. */
const SHORT: Record<string, string> = {
  'glass-bangles': 'Glass', 'metal-bangles': 'Metal', 'jewellery-collection': 'Jewellery',
  'kids-metal-bangles': 'Bachi metal', 'kids-bangles': 'Bachi', 'stainless-steel-bangles': 'Steel', 'ph-metal-deals': 'Metal box',
  'plastic-deal-box': 'Plastic box', 'bridal-collection': 'Dulhan', 'bridal-mehendi': 'Mehndi', 'bangles-storage-boxs': 'Storage box',
};
export const shortName = (category: Category) => SHORT[category.slug] ?? category.title;

export const mainCategories = (categories: Category[]) =>
  categories.filter((category) => category.count > 0 && !category.hidden).sort((a, b) => b.count - a.count);

/** Every kind as a tag: its short name, and the admin's picture of it or its first design's photo. */
export const kindTags = (cards: Card[], categories: Category[]) => mainCategories(categories).map((item) => ({
  slug: item.slug, label: shortName(item), count: item.count,
  photo: item.photo || (cards.find((card) => card.stock > 0 && inCategory(card, item.slug))?.photo ?? ''),
}));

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

export const liveOf = (cards: Card[]) => cards.filter((card) => card.stock > 0);
/** Every Mega Deal, the biggest saving first. */
export const dealsOf = (cards: Card[]) => liveOf(cards).filter((card) => card.deal && card.was > 0).sort((a, b) => (b.was - b.price) / b.was - (a.was - a.price) / a.was);

/** One of each kind in turn, so walking through everything never shows twenty of the same kind in a row. */
export function mixed(cards: Card[]) {
  const kinds = new Map<string, Card[]>();
  for (const card of cards) kinds.set(card.category, [...(kinds.get(card.category) ?? []), card]);
  const lists = [...kinds.values()].sort((a, b) => b.length - a.length);
  const out: Card[] = [];
  for (let round = 0; out.length < cards.length; round += 1) for (const list of lists) if (list[round]) out.push(list[round]);
  return out;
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

const COMMON = new Set(['with', 'and', 'in', 'for', 'of', 'the', 'set', 'bangles', 'bangle', 'darjan', 'choorian', 'pieces', 'gold', 'tone', 'silver', 'multicolor', 'rainbow']);
const wordsOf = (title: string) => new Set(title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 1));

/** Designs most like this one: the more words of the name they share the better, then the same kind and a near price. */
export function similarTo(cards: Card[], to: Pick<Card, 'id' | 'title' | 'category' | 'price'>, size: number) {
  const mine = wordsOf(to.title);
  return cards
    .filter((card) => card.stock > 0 && card.id !== to.id)
    .map((card) => {
      let score = 0;
      for (const word of wordsOf(card.title)) if (mine.has(word)) score += COMMON.has(word) ? 1 : 3;
      if (card.category === to.category) score += 5;
      score -= Math.min(3, Math.abs(Math.log(card.price / to.price)));
      return { card, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, size)
    .map((item) => item.card);
}

/** What suits this customer: the kinds and sizes she looked at and liked, otherwise a good mix of everything. */
export function forHer(cards: Card[], mine: { liked: string[]; seen: string[]; size: string }, size: number) {
  const weight = new Map<string, number>();
  const known = new Set([...mine.liked, ...mine.seen]);
  for (const [ids, points] of [[mine.liked, 3], [mine.seen, 1]] as const) {
    for (const id of ids) { const card = cards.find((item) => item.id === id); if (card) weight.set(card.category, (weight.get(card.category) ?? 0) + points); }
  }
  const turn = new Map<string, number>();
  return cards
    .filter((card) => card.stock > 0 && !known.has(card.id))
    .map((card) => {
      // Each further one of the same kind counts less, so the row stays mixed.
      const nth = (turn.get(card.category) ?? 0) + 1;
      turn.set(card.category, nth);
      const fits = mine.size && card.sizes.includes(mine.size) ? 1.5 : 0;
      return { card, score: Math.min(6, weight.get(card.category) ?? 0) + fits + (card.deal ? 1.5 : 0) + (card.fresh ? 1 : 0) - nth * 1.1 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, size)
    .map((item) => item.card);
}

/** The shape most of these photos have, so as few as possible need a soft ground around them. */
export const frameOf = (cards: Card[]) => {
  const sorted = cards.map((card) => card.ratio).sort((a, b) => a - b);
  return Math.max(0.75, Math.min(1.1, sorted[sorted.length >> 1] ?? 1));
};

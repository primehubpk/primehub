import { inCategory } from './catalog';
import { boxOrder } from './dealBoxes';
import { familyOrder } from './families';
import { searchCards } from './search';
import type { BoxKind, Card, Category } from './types';

/** Shorter names for buttons; the full category name stays everywhere else. */
const SHORT: Record<string, string> = {
  'glass-bangles': 'Glass', 'metal-bangles': 'Metal', 'jewellery-collection': 'Jewellery',
  'kids-metal-bangles': 'Bachi metal', 'kids-bangles': 'Bachi', 'stainless-steel-bangles': 'Steel', 'ph-metal-deals': 'Metal box',
  'plastic-deal-box': 'Plastic box', 'bridal-collection': 'Dulhan', 'bridal-mehendi': 'Mehndi', 'bangles-storage-boxs': 'Storage box', 'fancy-kangan-set': 'Kangan Set',
};
export const shortName = (category: Category) => SHORT[category.slug] ?? category.title;

export const mainCategories = (categories: Category[]) =>
  categories.filter((category) => category.count > 0 && !category.hidden).sort((a, b) => b.count - a.count);

/** Every kind as a tag: its names, how many designs it has, and the admin's picture of it or its first design's photo. */
export const kindTags = (cards: Card[], categories: Category[]) => mainCategories(categories).map((item) => {
  const first = cards.find((card) => card.stock > 0 && inCategory(card, item.slug));
  return {
    slug: item.slug, label: shortName(item), title: item.title.charAt(0).toUpperCase() + item.title.slice(1), count: item.count,
    photo: item.photo || (first?.photo ?? ''), ratio: item.photo ? 1 : first?.ratio ?? 1,
  };
});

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
/** What stood in Mega Deals and is no deal box: it opens the For You row. The biggest saving first. */
const offersOf = (cards: Card[]) => liveOf(cards).filter((card) => card.deal && !card.box && card.was > 0).sort((a, b) => (b.was - b.price) / b.was - (a.was - a.price) / a.was);

/** The deal boxes of one kind in their own order. Glass and metal never stand in one row. */
export const boxesOf = (cards: Card[], kind: BoxKind) => liveOf(cards).filter((card) => card.box?.kind === kind).sort((a, b) => boxOrder(a.id) - boxOrder(b.id));

/** Everything offered beside this one: the boxes of its kind, the kangan sets, or its own design in other colours. */
export const choicesFor = (cards: Card[], card: Card) => {
  if (card.box) return boxesOf(cards, card.box.kind);
  return card.family ? liveOf(cards).filter((item) => item.family?.key === card.family!.key).sort((a, b) => familyOrder(a.id) - familyOrder(b.id)) : [];
};

/** One of each kind in turn, so walking through everything never shows twenty of the same kind in a row. */
export function mixed(cards: Card[]) {
  const kinds = new Map<string, Card[]>();
  for (const card of cards) kinds.set(card.category, [...(kinds.get(card.category) ?? []), card]);
  const lists = [...kinds.values()].sort((a, b) => b.length - a.length);
  const out: Card[] = [];
  for (let round = 0; out.length < cards.length; round += 1) for (const list of lists) if (list[round]) out.push(list[round]);
  return out;
}

const COMMON = new Set(['with', 'and', 'in', 'for', 'of', 'the', 'set', 'bangles', 'bangle', 'darjan', 'choorian', 'pieces', 'gold', 'tone', 'silver', 'multicolor', 'rainbow']);
const wordsOf = (title: string) => new Set(title.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 1));

type Design = Pick<Card, 'id' | 'title' | 'category' | 'price' | 'near' | 'box'>;
/** How far down the list of looks a design stands: 1 for the most alike, 0 for one that is not in it. */
const alike = (to: Design, card: Card) => {
  if (!to.near || !card.look) return 0;
  for (let at = 0; at < to.near.length; at += 2) if (to.near.startsWith(card.look, at)) return 1 - at / (to.near.length * 1.6);
  return 0;
};
const isKids = (category: string) => /kids/i.test(category);

/**
 * Designs most like this one: first by how they look, then by the words of the name, the kind and a
 * near price. Beside a glass box stands no metal box, and the other way round.
 */
export function similarTo(cards: Card[], to: Design, size: number) {
  const mine = wordsOf(to.title);
  return cards
    .filter((card) => card.stock > 0 && card.id !== to.id && !(to.box && card.box && card.box.kind !== to.box.kind))
    .map((card) => {
      let words = 0;
      for (const word of wordsOf(card.title)) if (mine.has(word)) words += COMMON.has(word) ? 0.5 : 2;
      let score = alike(to, card) * 12 + Math.min(6, words);
      if (card.category === to.category) score += 3;
      if (isKids(card.category) !== isKids(to.category)) score -= 6;
      score -= Math.min(3, Math.abs(Math.log(card.price / to.price)));
      return { card, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, size)
    .map((item) => item.card);
}

/**
 * The For You row: what she searched for and designs like the ones she opened, taking turns, and
 * then the offers that used to stand in Mega Deals. Before she has done either, only the offers.
 */
export function forYou(cards: Card[], mine: { seen: string[]; searched: string[] }, size: number) {
  const live = liveOf(cards).filter((card) => !card.box);
  const searches = mine.searched.slice(0, 4).map((words) => searchCards(live, words).slice(0, 8));
  const looks = mine.seen.slice(0, 4).flatMap((id) => { const card = cards.find((item) => item.id === id); return card ? [similarTo(live, card, 6)] : []; });
  const lists = searches.flatMap((list, index) => (looks[index] ? [list, looks[index]] : [list])).concat(looks.slice(searches.length));
  const row = new Map<string, Card>();
  for (let at = 0; at < 8; at += 1) for (const list of lists) if (list[at]) row.set(list[at].id, list[at]);
  for (const card of [...offersOf(cards), ...live]) { if (row.size >= size) break; row.set(card.id, card); }
  return [...row.values()].slice(0, size);
}

/** What suits this customer: the kinds and sizes she looked at, otherwise a good mix of everything. */
export function forHer(cards: Card[], mine: { seen: string[]; size: string }, size: number) {
  const weight = new Map<string, number>();
  const known = new Set(mine.seen);
  for (const id of mine.seen) { const card = cards.find((item) => item.id === id); if (card) weight.set(card.category, (weight.get(card.category) ?? 0) + 1); }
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

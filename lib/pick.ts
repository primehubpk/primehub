import { inCategory } from './catalog';
import type { Card, Category } from './types';

/** Shorter names for buttons; the full category name stays everywhere else. */
const SHORT: Record<string, string> = {
  'glass-bangles': 'Glass', 'metal-bangles': 'Metal', 'jewellery-collection': 'Jewellery', 'jewellery-bangles': 'Kangan',
  'kids-metal-bangles': 'Bachi metal', 'kids-bangles': 'Bachi', 'stainless-steel-bangles': 'Steel', 'ph-metal-deals': 'Metal box',
  'ladies-handbags': 'Bags', watches: 'Ghari', 'plastic-deal-box': 'Plastic box', 'bridal-collection': 'Dulhan', 'bridal-mehendi': 'Mehndi',
};
export const shortName = (category: Category) => SHORT[category.slug] ?? category.title;

export const mainCategories = (categories: Category[]) =>
  categories.filter((category) => category.count > 0 && !category.hidden).sort((a, b) => b.count - a.count);

const inStock = (card: Card) => card.stock > 0;
const byDeal = (a: Card, b: Card) => Number(b.deal) - Number(a.deal);

export function standGroups(cards: Card[], categories: Category[], size = 9, tabs = 7) {
  const live = cards.filter(inStock);
  const main = mainCategories(categories);
  const top = main.slice(0, tabs);
  // The first tab mixes one good piece of each kind, so the first look shows the whole range.
  const mix: Card[] = [];
  const lists = top.map((category) => live.filter((card) => inCategory(card, category.slug)).sort(byDeal));
  for (let round = 0; mix.length < size && round < size; round += 1) {
    for (const list of lists) if (list[round] && mix.length < size) mix.push(list[round]);
  }
  return [
    { slug: 'khaas', label: 'Khaas', cards: mix },
    ...top.map((category, index) => ({ slug: category.slug, label: shortName(category), cards: lists[index].slice(0, size) })),
  ].filter((group) => group.cards.length >= 3);
}

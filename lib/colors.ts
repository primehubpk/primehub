import type { Card } from './types';

/** Bangle colours a customer asks for, found from the words in the titles. */
export const COLORS = [
  { key: 'lal', label: 'Lal', paint: '#D01F2E', words: /\b(red|ruby|crimson|scarlet|lal)\b/i },
  { key: 'mehroon', label: 'Mehroon', paint: '#6E1230', words: /\b(maroon|burgundy|mehroon|wine)\b/i },
  { key: 'gulabi', label: 'Gulabi', paint: '#EC5C9B', words: /\b(pink|rose|fuchsia|magenta|blush)\b/i },
  { key: 'hara', label: 'Hara', paint: '#0B8A5F', words: /\b(green|emerald|mint|olive)\b/i },
  { key: 'neela', label: 'Neela', paint: '#2456C9', words: /\b(blue|navy|turquoise|teal|aqua|sapphire)\b/i },
  { key: 'sunehri', label: 'Sunehri', paint: '#D9A23C', words: /\b(gold|golden)\b/i },
  { key: 'silver', label: 'Silver', paint: '#AEB4C2', words: /\bsilver\b/i },
  { key: 'kala', label: 'Kala', paint: '#221C24', words: /\bblack\b/i },
  { key: 'rangeen', label: 'Rangeen', paint: 'conic', words: /\b(multi\s?-?colou?r(ed)?|rainbow|assorted|colou?rful)\b/i },
] as const;

export const hasColor = (card: Card, key: string) => COLORS.find((color) => color.key === key)?.words.test(card.title) ?? false;

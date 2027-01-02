import type { Card } from './types';

/** Words customers type, next to the English words in the titles. */
const SAME: Record<string, string[]> = {
  choori: ['bangle', 'bangles'], choorian: ['bangle', 'bangles'], churi: ['bangle'], churian: ['bangle'], choriyan: ['bangle'], chudi: ['bangle'], chudiyan: ['bangle'],
  kangan: ['kangan', 'kada', 'kadas'], kara: ['kada', 'kadas', 'kangan'], kaanch: ['glass'], kanch: ['glass'], sheesha: ['glass'], shisha: ['glass'],
  lal: ['red', 'ruby', 'maroon'], laal: ['red', 'ruby'], hara: ['green', 'emerald'], sabz: ['green', 'emerald'], neela: ['blue', 'navy'], kala: ['black'], kali: ['black'], safaid: ['white', 'pearl'], safed: ['white', 'pearl'],
  gulabi: ['pink'], sunehri: ['gold', 'golden'], sona: ['gold', 'golden'], chandi: ['silver'], silver: ['silver'], peela: ['yellow'], jamni: ['purple', 'lilac'], mehroon: ['maroon', 'burgundy', 'mehroon'],
  bachi: ['kids', 'baby', 'girl'], bachay: ['kids', 'baby'], bacho: ['kids', 'baby'], bachon: ['kids', 'baby'], dulhan: ['bridal'], shadi: ['bridal', 'wedding'], mehndi: ['mehndi', 'mehendi', 'mehandi'],
  ghari: ['watch', 'watches'], bag: ['bag', 'handbag', 'bags'], purse: ['bag', 'handbag'], haar: ['necklace', 'haar'], necklace: ['necklace', 'haar'], bali: ['earring', 'earrings'], jhumka: ['jhumka', 'jhumki', 'earring'],
  moti: ['pearl', 'bead'], nag: ['stone', 'crystal'], dabba: ['box'], box: ['box'], ghungroo: ['ghungroo'], steel: ['steel', 'stainless'],
};

/** One wrong or missing letter is forgiven in words of five letters or more. */
function near(a: string, b: string) {
  if (a === b || b.startsWith(a)) return true;
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let slips = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i += 1; j += 1; continue; }
    slips += 1;
    if (slips > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else { i += 1; j += 1; }
  }
  return slips + (a.length - i) + (b.length - j) <= 1;
}

/** Roman Urdu has no fixed spelling: "chori", "choori" and "chooriyan" all mean the same. */
function meanings(word: string) {
  const key = word in SAME ? word : Object.keys(SAME).find((known) => word.length > 3 && known.length > 3 && near(word, known));
  return [word, ...(key ? SAME[key] : [])];
}

export function searchCards(cards: Card[], query: string) {
  const words = query.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
  if (!words.length) return cards;
  const wanted = words.map((word) => ({ word, options: meanings(word) }));
  const found: Array<{ card: Card; score: number }> = [];
  for (const card of cards) {
    const title = card.title.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
    const category = card.category.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
    let score = 0;
    let all = true;
    for (const { word, options } of wanted) {
      const inTitle = options.some((option) => title.some((part) => near(option, part)));
      const inCategory = options.some((option) => category.some((part) => near(option, part)));
      if (inTitle) score += 3;
      else if (inCategory) score += 2;
      else if (card.sizes.includes(word)) score += 1;
      else { all = false; break; }
    }
    if (all) found.push({ card, score });
  }
  return found.sort((a, b) => b.score - a.score).map((item) => item.card);
}

/** The names, out of a short list such as the categories, that fit what is typed. */
export function searchNames<T extends { title: string; label: string }>(items: T[], query: string) {
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  return items.filter((item) => {
    const parts = `${item.title} ${item.label}`.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    return words.every((word) => meanings(word).some((option) => parts.some((part) => near(option, part))));
  });
}

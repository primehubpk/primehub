import type { Book, Lang, Own } from './lang';

/** A line found on the page: where it is saved, in which of its forms ("1 cheez|{0} cheezein"), and what stands in it for {0}, {1}. */
export type Found = { keys: string[]; forms: string[]; form: number; values: Array<[at: number, value: string]>; shown: string };

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();
const plain = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Finds the line of the code behind a text that stands on the page. Only the Edit button uses it. */
export function textFinder(lang: Lang, { words }: Pick<Book, 'words'>, own: Own, keys: Iterable<string>) {
  const whole = new Map<string, Found>();
  const withValues: Array<{ regex: RegExp; places: number[]; size: number; found: Omit<Found, 'values' | 'shown'> }> = [];
  for (const key of new Set(keys)) {
    const forms = (own[key] ?? (lang === 'ro' ? key : words[key] ?? key)).split('|');
    forms.forEach((text, form) => {
      const line = tidy(text);
      const places = [...line.matchAll(/\{(\d)\}/g)].map((match) => Number(match[1]));
      if (!places.length) {
        const before = whole.get(line);
        // Two lines of the code that read the same here are changed together.
        if (before) before.keys.push(key); else if (line) whole.set(line, { keys: [key], forms, form, values: [], shown: line });
        return;
      }
      const letters = line.replace(/\{\d\}/g, '').replace(/[^\p{L}]/gu, '');
      if (letters.length < 2) return;
      withValues.push({ regex: new RegExp(`^${line.split(/\{\d\}/).map(plain).join('(.+?)')}$`, 'u'), places, size: letters.length, found: { keys: [key], forms, form } });
    });
  }
  withValues.sort((a, b) => b.size - a.size);
  return (text: string): Found | null => {
    const shown = tidy(text);
    if (!shown) return null;
    const same = whole.get(shown);
    if (same) return same;
    for (const { regex, places, found } of withValues) {
      const match = regex.exec(shown);
      if (match) return { ...found, shown, values: places.map((at, index) => [at, match[index + 1]]) };
    }
    return null;
  };
}

/** What is saved for the new text. Null when a number that the site fills in by itself is no longer in it. */
export function lineFor(found: Found, typed: string): string | null {
  let text = tidy(typed.replace(/\|/g, '/'));
  for (const [at, value] of found.values) {
    const place = text.indexOf(value);
    if (place < 0) return null;
    text = `${text.slice(0, place)}{${at}}${text.slice(place + value.length)}`;
  }
  return text ? found.forms.map((form, index) => (index === found.form ? text : form)).join('|') : null;
}

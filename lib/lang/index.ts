import { urduName } from './urdu';

/**
 * Three languages. The site is written in Roman Urdu; each of the other two has a list of words
 * (en.ts, ur.ts) from the Roman line to its own. A line without a translation stays Roman, and the
 * test in tests/lang.test.ts names it.
 */
export const LANGS = ['ro', 'en', 'ur'] as const;
export type Lang = (typeof LANGS)[number];
/** Read by the rewrites in next.config.js, so each language has ready-made pages under the same address. */
export const LANG_COOKIE = 'lang';
export const isLang = (value: string): value is Lang => (LANGS as readonly string[]).includes(value);

/** `words`: whole lines. `names`: the single words product names are made of; lib/lang/urdu.ts says what a | in one means. */
export type Book = { words: Record<string, string>; names: Record<string, string> };
/** Lines the owner wrote over with the Edit button, by their Roman line. They stand above the lists, in all three languages. */
export type Own = Record<string, string>;
export type Texts = Record<Lang, Own>;
export type T = {
  /** A line, with {0}, {1}... filled in. "1 bangle|{0} bangles" picks by the first number. */
  (text: string, ...values: Array<string | number>): string;
  /** A product's name. */
  title: (title: string) => string;
  lang: Lang;
};

const fill = (text: string, values: Array<string | number>) => {
  const forms = text.split('|');
  const form = forms.length > 1 && Number(values[0]) !== 1 ? forms[1] : forms[0];
  return form.replace(/\{(\d)\}/g, (_, at) => String(values[Number(at)] ?? ''));
};

/** "20 darjan" is the line "{0} darjan" with a 20 in it. */
const withoutNumbers = (text: string) => {
  const numbers: string[] = [];
  return { pattern: text.replace(/\d+(?:\.\d+)?/g, (number) => `{${numbers.push(number) - 1}}`), numbers };
};

export function translator(lang: Lang, { words, names }: Book, own: Own = {}): T {
  const changed = Object.keys(own).length > 0;
  const comma = lang === 'ur' ? '، ' : ', ';
  /** Is every word of this line in the list of single words? */
  const spoken = (text: string) => lang === 'ur' && /[a-z]/i.test(text) && text.toLowerCase().split(/[^a-z0-9.'-]+/).every((word) => !word || !/[a-z]/.test(word) || names[word] !== undefined);
  const say = (text: string, values: Array<string | number>): string => {
    if (changed && text) {
      if (own[text] !== undefined) return fill(own[text], values);
      const { pattern, numbers } = withoutNumbers(text);
      if (!values.length && numbers.length && own[pattern] !== undefined) return fill(own[pattern], numbers);
    }
    if (lang === 'ro' || !text) return fill(text, values);
    if (words[text] !== undefined) return fill(words[text], values);
    if (!values.length) {
      const { pattern, numbers } = withoutNumbers(text);
      if (numbers.length && words[pattern] !== undefined) return fill(words[pattern], numbers);
      for (const [cut, glue] of [[' · ', ' · '], [': ', ': '], [', ', comma], [' + ', ' + '], [' & ', lang === 'ur' ? ' اور ' : ' & '], [' aur ', lang === 'ur' ? ' اور ' : ' and ']]) {
        if (text.includes(cut) && (lang !== 'ur' || !spoken(text))) return text.split(cut).map((part) => { const said = say(part, []); return cut === ': ' && said === part ? title(part) : said; }).join(glue);
      }
      // Urdu and Roman Urdu put their words in the same order, so a line made of known words can be said word by word.
      if (spoken(text)) return name(text).replace(/,/g, '،').replace(/ & /g, ' اور ');
    }
    return fill(text, values);
  };
  /** "Ball-Bead" is two words of the list. */
  function word(text: string): string {
    const known = names[text.toLowerCase()]?.split('|')[0];
    return known ?? (text.includes('-') ? text.split('-').map((part) => names[part.toLowerCase()]?.split('|')[0] ?? part).join(lang === 'ur' ? ' ' : '-') : text);
  }
  function name(text: string) {
    const parts = text.split(/([^A-Za-z0-9.'-]+)/);
    let out = '';
    for (let at = 0; at < parts.length; at += 1) {
      const pair = `${parts[at]}${parts[at + 1] ?? ''}${parts[at + 2] ?? ''}`.toLowerCase();
      if (at + 2 < parts.length && names[pair] !== undefined) { out += names[pair].split('|')[0]; at += 2; } else out += word(parts[at]);
    }
    return out.replace(/\s+/g, ' ').trim();
  }
  function title(text: string): string {
    if (own[text] !== undefined) return own[text];
    const [first, ...packs] = text.split(' — ');
    if (own[first] !== undefined) return [own[first], ...packs.map((pack) => say(pack, []))].join(' — ');
    if (lang === 'ro' || !text) return text;
    if (words[text] !== undefined) return words[text];
    return [words[first] ?? (lang === 'ur' && /[a-z]/i.test(first) ? urduName(first, names) : name(first)), ...packs.map((pack) => say(pack, []))].join(' — ');
  }
  return Object.assign((text: string, ...values: Array<string | number>) => say(text, values), { title, lang });
}

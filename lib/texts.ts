import { isLang, LANGS, type Lang, type Own, type Texts } from './lang';

/**
 * The lines of the site that the owner wrote himself with the Edit button. They sit in the settings
 * that every page already reads, so they cost no read of their own: { en: { "Add to Cart": "Buy" } }.
 */
const FIELD = 'siteTexts';
const LONGEST = 600;

type Settings = Record<string, unknown>;

export function textsOf(main: Settings): Texts {
  const saved = (main[FIELD] ?? {}) as Partial<Record<Lang, Own>>;
  return Object.fromEntries(LANGS.map((lang) => [lang, Object.fromEntries(Object.entries(saved[lang] ?? {}).filter(([, line]) => typeof line === 'string' && line))])) as Texts;
}

export class TextError extends Error {}

/** The settings with these lines changed in one language. Without a text the old lines come back. */
export function withTexts(main: Settings, lang: unknown, keys: unknown, text: unknown): Settings {
  const lines = (Array.isArray(keys) ? keys : []).map(String).filter((key) => key && key.length <= LONGEST).slice(0, 20);
  if (!isLang(String(lang)) || !lines.length) throw new TextError('Ye likhai nahi mili.');
  const next = text === null ? '' : String(text ?? '').replace(/[ \t]+/g, ' ').trim();
  if (text !== null && !next) throw new TextError('Likhai khali nahi ho sakti.');
  if (next.length > LONGEST) throw new TextError('Ye bohat lambi hai. Choti likhein.');
  const known = lang as Lang;
  const texts = textsOf(main);
  const own = { ...texts[known] };
  for (const line of lines) { if (next) own[line] = next; else delete own[line]; }
  return { ...main, [FIELD]: { ...texts, [known]: own } };
}

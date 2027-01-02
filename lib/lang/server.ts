import 'server-only';
import { EN } from './en';
import { type Book, isLang, type Lang, type T, translator } from './index';
import { UR } from './ur';

const BOOKS: Record<Lang, Book> = { ro: { words: {}, names: {} }, en: EN, ur: UR };
export const bookOf = (lang: Lang) => BOOKS[lang];

export type LangParams = { params: Promise<{ lang: string }> };
/** The language of the page that is being made. */
export async function pageT({ params }: LangParams): Promise<T> {
  const { lang } = await params;
  const known = isLang(lang) ? lang : 'ro';
  return translator(known, BOOKS[known]);
}

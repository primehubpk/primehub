/** Old campaign words that must not reach a customer of this store. */
const RETIRED = /\b(wholesale|resale|resell(?:er|ing)?|bogo|buy\s*1\s*get\s*1|buy one get one|free (?:pack|dozen|dabba))\b/i;

/** The same thing said twice, or a word that says nothing. */
const TWICE: Array<[RegExp, string]> = [
  [/\bkangan bangles\b/gi, 'Kangan'], [/\btops earrings\b/gi, 'Tops'], [/\bmehandi henna\b/gi, 'Mehandi'], [/\bfine slim\b/gi, 'Slim'], [/\bhigher velvety\b/gi, 'Velvet'],
  [/\brainbow multicolou?r\b|\bmulticolou?r rainbow\b/gi, 'Rainbow'], [/\bshop pack\b/gi, 'Pack'], [/\bbundle selection\b/gi, 'Bundle'], [/\bcolou?r shade chart\b/gi, 'Color Range'], [/\b(\w{3,}) \1\b/gi, '$1'],
];

export function cleanTitle(value: unknown) {
  return TWICE.reduce((title, [twice, once]) => title.replace(twice, once), String(value ?? ''))
    .replace(/\bwholesale\b/gi, '')
    .replace(/\s*-\s*Jewellery Collection\s*$/i, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.—-])\s*$/, '')
    .trim();
}

/** Ages of the kids sizes as the owner gave them on 2 Jan 2027; the saved descriptions still have older ones. */
const KIDS_AGES: Record<string, string> = { 8: '1–2', 10: '2–5', 12: '5–8' };

/** Drops whole sentences that still talk about retired offers or bulk buying. */
export function cleanDescription(value: unknown) {
  return String(value ?? '')
    .replace(/\b(8|10|12)( number\b[^\d\n]*)\d+(?:[–/-]\d+)+(?= year)/gi, (_, size, between) => `${size}${between}${KIDS_AGES[size]}`)
    .split(/\n+/)
    .map((line) => (line.match(/[^.!?]+(?:[.!?](?=\s|$)|[.!?]+|$)/g) ?? [])
      .filter((sentence) => !RETIRED.test(sentence))
      .join('')
      .replace(/\s+/g, ' ')
      .trim())
    .filter(Boolean)
    .join('\n');
}

export function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** 1 cheez, 2 cheezein. */
export const things = (count: number) => `${count} ${count === 1 ? 'cheez' : 'cheezein'}`;

export function rupees(value: number) {
  return `Rs\u00a0${Math.round(value).toLocaleString('en-PK')}`;
}

/** 0300 1234567, +92 300..., 92300... all become 03001234567; '' when it is not a Pakistani mobile. */
export function pakMobile(value: unknown) {
  const digits = String(value ?? '').replace(/\D/g, '').replace(/^0092/, '92').replace(/^92(?=3)/, '0').replace(/^3/, '03');
  return /^03\d{9}$/.test(digits) ? digits : '';
}

export function whatsappLink(number: string, message?: string) {
  const digits = number.replace(/\D/g, '').replace(/^0/, '92');
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

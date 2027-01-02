import { slugify } from './text';
import type { Facts } from './types';

/**
 * Reads a product's own title and description and says plainly what the customer gets: what it is
 * made of, how many darjan or pieces, which colours. Only what the shop wrote is used. What it
 * never wrote stays empty, and the details card then tells the customer to ask.
 */

/** Old import names that were typed as one word. */
const NAMES: Record<string, string> = {
  'premiumnecklace oneset': 'Premium Necklace Set', 'hairtaj one elegant crystal bridal crown tiara': 'Crystal Bridal Hair Taj', 'handring pacof3': 'Hand Rings — 3 Pieces',
  girlsnecklace: 'Girls Necklace', 'chinagold airrings onepair 199': 'China Gold Earrings Pair', 'bracelet oneset': 'Bracelet Set', 'airrings tikaset one 399': 'Earrings and Tikka Set',
  'kidsnecklace oneset': 'Kids Necklace Set', premiumloketoneset: 'Premium Locket Set', 'premium loket oneset': 'Premium Locket Set', 'fancyhairpin one': 'Fancy Hair Pin',
  'tops onepack 6 pair': 'Tops Earrings Pack — 6 Pairs', 'tulip braclet oneset': 'Tulip Bracelet Set', 'fancyloketboy one': 'Fancy Locket for Boys', 'sahary oneset 399': 'Sahare Set',
  'girlloketset oneset': 'Girls Locket Set', 'fancypin onepack 299': 'Fancy Pin Pack', 'fancyloket one 199': 'Fancy Locket', 'fancypayal 3 piece 599': 'Fancy Payal — 3 Pieces', 'kidsringsbox 299': 'Kids Rings Box',
  'kidsmetalfanncybangles oneset 8 10 kids bangles': 'Kids Fancy Metal Bangles Set', 'kidsmetal2 dozenset 8 2 kids bangles': 'Kids Metal Bangles Set — 2 Dozen', 'kidsbangles oneset 8 10 kids bangles': 'Kids Bangles Set',
  'kidsplastickarabox kids bangles': 'Kids Plastic Kara Box', 'kidsmarbelkkarabox 8 10 kids bangles': 'Kids Marble Kara Box', 'mirror set 26 metal bangles': 'Mirror Work Metal Bangles Set',
  'metalset pearl border metal bangles set': 'Pearl Border Metal Bangles Set', 'deal boxallsize multicolor velvet glass bangles set with fancy kara accents': 'Multicolor Velvet Glass Bangles Deal Box with Fancy Kara',
  'bridal mehandi 12 piece glass bangles set - traditional mehndi wear': 'Bridal Mehandi Glass Bangles Set — 12 Pieces', 'bridal mehandi 6 piece pack - premium dark stain henna cones': 'Bridal Mehandi Henna Cones — 6 Pieces',
  'multicolor glass bangles hand-worn color selection display': 'Multicolor Glass Bangles', 'glass bangles color collection with individual stacks — 20 dozen': 'Glass Bangles Color Collection — 20 Dozen',
  'new fancy metal one darjan metal bangles': 'New Fancy Metal Bangles — 1 Dozen', 'metal water proof deal box': 'Waterproof Metal Bangles Deal Box', 'matt metal waterproof deal box': 'Matt Waterproof Metal Bangles Deal Box',
  'metal matt dhamak deal box best budget deal': 'Matt Metal Bangles Dhamaka Deal Box', 'big deal metal water proof dhamaka pro 2': 'Waterproof Metal Bangles Dhamaka Deal Pro 2', 'metal matt waterproof 12 dozen deal box': 'Matt Waterproof Metal Bangles Deal Box — 12 Dozen',
  'metal nagina water proof bangles 3 darjan set wholesale deal': 'Nagina Waterproof Metal Bangles Set — 3 Dozen', 'metal nagina water proof bangles 3 darjan set deal': 'Nagina Waterproof Metal Bangles Set — 3 Dozen',
  'metal water proof pearl style sets beautiful deal box': 'Waterproof Pearl Style Metal Bangles Deal Box', 'metal water proof deal pearl gajra 12 sets': 'Waterproof Pearl Gajra Metal Bangles Deal — 12 Sets',
  'fancy 12 set metal bangles partywear & bridal': 'Fancy Partywear and Bridal Metal Bangles — 12 Sets', 'velvet pearl border bangles color selection collage': 'Velvet Pearl Border Metal Bangles', 'rainbow metallic bangles color variety display': 'Rainbow Metallic Bangles',
  'multicolor premium metal bangles set with wooden': 'Multicolor Premium Metal Bangles Set in Wooden Box', 'gajraset metal bangles - traditional pearl gajra partywear set': 'Pearl Gajra Metal Bangles Set',
  'steel 2 dozen stainless steel bangles set': 'Stainless Steel Bangles Set — 2 Dozen', 'plain metal waterproof metal bangles set - 1 dozen vibrant daily wear bangles': 'Plain Waterproof Metal Bangles Set — 1 Dozen',
  'metal matt dot 20 dozen waterproof metal bangles set - festive partywear deal': 'Matt Dot Waterproof Metal Bangles Set — 20 Dozen', 'plain matt waterproof metal bangles set - 20 dozen multicolor pack': 'Plain Matt Waterproof Metal Bangles Set — 20 Dozen',
  '20 dozen waterproof metal bangles dots set - festive partywear deal': 'Waterproof Metal Dot Bangles Set — 20 Dozen', 'jelly kara box glass bangles': 'Jelly Kara Glass Bangles Box', 'rainbow plain bangles colorful bulk stacks — 1 dozen': 'Rainbow Plain Metal Bangles — 1 Dozen',
  'marble pathar kara glass bangles': 'Marble Pathar Kara Glass Bangles', 'metal bangle set with pearl clusters - size all': 'Metal Bangle Set with Pearl Clusters', 'fancy metal bangles set with pearl kangan deal': 'Fancy Metal Bangles Set with Pearl Kangan',
};

/** Words about how the picture was taken, which say nothing about the bangles. */
const SCENE = [
  /\s+(?:with (?:blue )?flowers?(?: and)?(?: display)?|with (?:decorative )?floral display|with diwali decor)$/i,
  /\s+(?:displayed|worn|held|stacked)?\s*(?:on|in|near|beside|by|against)\s+(?:a\s+)?(?:white\s+|cream\s+|pearl\s+|pink\s+|navy\s+|navy blue\s+|rustic\s+|vintage\s+|shop\s+|retail\s+|floral\s+|green\s+|decorative\s+|colorful\s+|festive\s+|handheld\s+|jewelry\s+|dressing\s+)*(?:wrist|hand|fingers|satin|vanity(?:\s+(?:mirror|display))?|display(?:\s+(?:stand|cards|box))?|fabric|mirror|table|grass|room display|candle display|shop (?:rack|box|display)|rack|roll)$/i,
  /\s+(?:hand-worn\s+)?(?:close-up(?:\s+stack)?|(?:vertical\s+)?(?:shop|retail|gift|roll|colorful|variety)?\s*display(?:\s+stacks?)?|retail display|swatch gallery|color-swatch collection|color grid|color variety|color chart|selection collage|selection display)$/i,
  /\s+(?:wide|twin|upright|layered|double|triple|shop)?\s*(?:stacks?|assortment|coil)$/i,
];
const KIND: Record<string, string> = {
  'metal-bangles': 'Metal', 'glass-bangles': 'Glass', 'stainless-steel-bangles': 'Stainless Steel', 'ph-metal-deals': 'Metal', 'plastic-deal-box': 'Plastic', 'kids-metal-bangles': 'Kids Metal', 'kids-bangles': 'Kids', 'fancy-kangan-set': 'Metal',
};
const MADE_OF = /\b(metal|glass|steel|plastic|jelly|acrylic)\b/i;
const RINGS = /\b(bangles?|kangan|kadas?|kara|cuff)\b/i;
const DOZEN = '(?:dozens?|darjan|darzen)';

/** "20 Dozen", "12 Sets", "6 Pieces", "Pair" in any of the ways the shop has typed them. */
function packIn(text: string, rings: boolean): Pick<Facts, 'pack' | 'count'> | null {
  const clean = text.replace(/\bone(?=\s*(?:dozen|darjan))/gi, '1 ').replace(/\((?:\d+\s*)?(?:dozen|darjan|pieces?|bangles)\)/gi, ' ');
  let found = clean.match(new RegExp(`(\\d+)\\s*${DOZEN}`, 'i'));
  if (found) return { pack: `${found[1]} darjan`, count: `${Number(found[1]) * 12} choorian` };
  found = clean.match(/(\d+)\s*(?:-\s*)?(?:individual |complete |full )?(?:bangle )?sets?\b/i) ?? clean.match(/\bset of (\d+)\s+(?:individual |complete )?bangle sets/i);
  if (found) return { pack: `${found[1]} set`, count: '' };
  found = clean.match(/(\d+)\s*-?\s*(?:pieces?|pcs)\b/i) ?? clean.match(/\b(?:set|pack) of (\d+)\b(?!\s*(?:dozen|darjan))/i) ?? clean.match(/\b(\d+)\s+bangles\b/i);
  if (found) return { pack: `${found[1]} ${rings ? 'choorian' : 'pieces'}`, count: '' };
  found = clean.match(/(\d+)\s*pairs?\b/i);
  if (found) return Number(found[1]) === 1 && rings ? { pack: '1 jora', count: '2 choorian' } : { pack: `${found[1]} jor${Number(found[1]) === 1 ? 'a' : 'e'}`, count: '' };
  if (/\bpair\b/i.test(clean)) return { pack: '1 jora', count: rings ? '2 choorian' : '' };
  return null;
}

/** The shop's own title, with the old import codes put into words. */
const spoken = (title: string) => NAMES[title.toLowerCase().replace(/\s*jewellery collection\s*$/, '').trim()] ?? title.replace(/\s*jewellery collection\s*$/i, '');

/**
 * What the descriptions say in long English sentences ("Premium durable metal with chemical shine
 * finish"), in the few plain words a buyer needs. Each line: what to look for, what to say.
 */
type Plain = Array<[RegExp, string]>;
const MATERIALS: Plain = [
  [/stainless|steel/i, 'Stainless steel'], [/\b(?:metal|alloy)\b/i, 'Metal'], [/jelly/i, 'Jelly kaanch'], [/\bglass\b/i, 'Kaanch'], [/acrylic/i, 'Acrylic'], [/plastic/i, 'Plastic'], [/thread/i, 'Dhaaga'], [/henna/i, 'Mehndi'], [/\bframe\b/i, 'Mazboot frame'],
];
const EXTRAS: Plain = [
  [/water\s?proof/i, 'waterproof'], [/velvet/i, 'velvet'], [/glitter|shimmer|dots/i, 'glitter'], [/pearl|moti/i, 'moti'], [/mirror|kundan/i, 'sheesha'], [/stone|crystal|nag\b|studded/i, 'nag'], [/ghungroo/i, 'ghungroo'],
];
const USES: Plain = [
  [/daily|every\s?day|casual/i, 'Rozana'], [/eid/i, 'Eid'], [/wedding|brid|barat|walima|engagement/i, 'Shadi'], [/mehe?ndi|dhol|mayun/i, 'Mehndi'], [/part(?:y|ies)|function|celebration|event|gathering/i, 'Party'],
];
const COLORS: Plain = [
  [/multi|assort|variety|mix|spectrum|rich .*shades/i, 'Kai rang'], [/\bred\b/i, 'Laal'], [/maroon/i, 'Mehroon'], [/pink/i, 'Gulabi'], [/magenta/i, 'Magenta'], [/orange/i, 'Narangi'], [/peach/i, 'Peach'], [/yellow/i, 'Peela'], [/green|olive/i, 'Hara'], [/mint/i, 'Mint'], [/teal|turquoise|ferozi/i, 'Ferozi'], [/sky blue/i, 'Aasmani'], [/(?<!sky )\bblue\b/i, 'Neela'], [/purple/i, 'Jamni'], [/brown|copper/i, 'Brown'], [/black/i, 'Kala'], [/grey|pewter/i, 'Grey'], [/white|ivory|cream/i, 'Safaid'], [/rose gold/i, 'Rose gold'], [/(?<!rose )gold/i, 'Golden'], [/silver/i, 'Silver'],
];
const BOXES: Plain = [
  [/velvet gift/i, 'Velvet gift box mein'], [/wooden/i, 'Lakri ke box mein'], [/door organizer/i, '2 darwazon wala box, lock ke sath'], [/cones/i, '6 cone'], [/\bbox\b(?! packaging)/i, 'Box mein'],
];
const say = (text: string, plain: Plain) => plain.filter(([look]) => look.test(text)).map(([, word]) => word);
/** "Metal, waterproof, moti". Words nobody foresaw stay as they were written. */
const madeOf = (text: string) => { const [first] = say(text, MATERIALS); return first ? [first, ...say(text, EXTRAS)].join(', ') : text; };

const line = (description: string, name: string) => description.match(new RegExp(`^\\s*[•*-]?\\s*(?:${name})\\s*:\\s*(.+)$`, 'im'))?.[1].trim().replace(/\.$/, '') ?? '';
/** Import codes that were saved as if they were sentences. */
const isCode = (text: string) => /stocked for fast|\b26 2[24]\b|allsize|deal box$/i.test(text);

/** Sentences about careful wrapping, which tell nothing about what is inside. */
const POLITE = /^(?:delivered|securely?|safely|safe and|carefully|protective|premium (?:packaging|protective)|standard set|packed safely|card packaging|comes in a safe, protective|securely packaged)/i;

export function factsOf(written: string, description: string): Facts {
  const title = spoken(written);
  const box = line(description, 'Box Packaging|Packaging');
  const material = line(description, 'Material');
  const rings = RINGS.test(title) && !/storage|mehndi jewellery|necklace|earring/i.test(title);
  const fromTitle = packIn(title, rings), fromBox = packIn(box, rings);
  const both = fromTitle ?? fromBox;
  const facts: Facts = {
    pack: both?.pack ?? '',
    count: both?.count ?? '',
    material: isCode(material) ? '' : madeOf(material),
    colors: say(line(description, 'Colors?'), COLORS).join(', '),
    use: say(line(description, 'Occasions?'), USES).join(', '),
    box: isCode(box) || POLITE.test(box) || (fromBox && !/\bcone|organizer|multi-rod/i.test(box)) ? '' : say(box, BOXES)[0] ?? '',
  };
  return facts;
}

/** The ways a pack is counted, in the admin and on the card. */
export const UNITS = ['choorian', 'darjan', 'set', 'jore', 'pieces'] as const;

/** "6 choorian" as the owner typed it in the admin, or null when he has not. */
export function typedPack(value: unknown): Pick<Facts, 'pack' | 'count'> | null {
  const found = /^([1-9]\d{0,2}) (choorian|darjan|set|jora|jore|pieces)$/.exec(String(value ?? ''));
  if (!found) return null;
  return { pack: found[0], count: found[2] === 'darjan' ? `${Number(found[1]) * 12} choorian` : '' };
}

/** What the title and the description disagree about; the owner gets these as a list. */
export function packClash(written: string, description: string) {
  const title = spoken(written);
  const rings = RINGS.test(title);
  const a = packIn(title, rings)?.pack, b = packIn(line(description, 'Box Packaging|Packaging'), rings)?.pack;
  return a && b && a !== b ? [a, b] : null;
}

/** The product's name as the customer reads it: what it is, what it is made of, how much is in it. */
export function fullName(title: string, category: string, facts: Facts) {
  let name = spoken(title);
  name = name.replace(/^deal box\s*(?=\S)/i, '').replace(/^(.{14,}?)\s+[-–]\s+.*$/, '$1').split(' — ')[0];
  for (let round = 0; round < 3; round += 1) for (const scene of SCENE) if (name.replace(scene, '').split(' ').length > 1) name = name.replace(scene, '');
  name = name.replace(new RegExp(`\\s*\\b(?:\\d+|one)\\s*${DOZEN}\\b(?:\\s+set)?`, 'i'), '').replace(/\s*\b(?:set of \d+|\d+\s*(?:-?\s*pieces?|pcs)(?:\s+(?:bangle\s+)?set)?)\b/i, ' Set').replace(/\bSet\s+(?:\w+\s+)?Set\b/i, 'Set').replace(/\b\d+ (?=bangles set)/i, '').replace(/\bpair\s*$/i, '');
  const kind = KIND[slugify(category)];
  if (kind) {
    const missing = kind.split(/ (?=Metal)/).filter((word) => !new RegExp(`\\b${word.split(' ').pop()}`, 'i').test(name) && !(word !== 'Kids' && MADE_OF.test(name))).join(' ');
    if (missing && RINGS.test(name)) name = name.replace(/\b(?=(?:bangles?|kangan|kadas?|cuff)\b)/i, `${missing} `);
  }
  name = name.replace(/\s+/g, ' ').replace(/[\s,&-]+$/, '').trim();
  name = name.replace(/(^|\s)([a-z])(\w*)/g, (word, space, first, rest) => (/^(with|and|in|for|of|on|to)$/.test(first + rest) ? word : space + first.toUpperCase() + rest));
  return facts.pack ? `${name} — ${facts.pack}` : name;
}

/** The name without its pack, for places that show the pack on a line of its own. */
/** The telling words of a name, short enough to be read whole in the search box of a narrow phone. */
export function searchName(title: string) {
  const words = plainName(title).replace(/\b(with|in|for|from)\b.*$/i, '').replace(/\b(metal|glass|plastic|stainless|steel|bangles?|box|set|bundle|pack|roll|deal|gift|tray|design|new|\w+-tone)\b/gi, ' ').replace(/[^\w\s-]/g, ' ').split(/\s+/).filter((word) => word.length > 1 && !/^and$/i.test(word));
  let name = '';
  for (const word of words) { if (`${name} ${word}`.trim().length > 13) break; name = `${name} ${word}`.trim(); }
  return name;
}

export const plainName = (title: string) => title.split(' — ')[0];

/** Whether "how many bangles" is a question at all: not for a necklace or a storage box. */
export const isBangles = (category: string) => !/jewel|storage|mehend/i.test(category);

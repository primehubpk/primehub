import type { BoxKind } from './types';

/**
 * The deal boxes of the home page, in the order they stand there (Junaid, 2 Jan 2027). What kind a
 * box is goes by what lies in it, not by the category it was saved under. `name` is the short name
 * on the choices inside a box.
 */
type Box = {
  name: string;
  /** What lies in it, a short line each: how much first, then what comes with it. Read off its own photo. */
  inside?: string[];
  /** How much is in it, where the saved title does not say it. */
  pack?: string;
  /** Half of what the photo shows is sold as one, and the customer is told so. */
  half?: boolean;
};

/** Ten rolls in ten colours, a darjan each (so Junaid counts them), and what lies beside them. */
const ten = (name: string, bangles: string, beside: string, metal = true): Box => ({ name, pack: metal ? '10 darjan + metal bangles' : '10 darjan', inside: [`10 darjan ${bangles}`, '10 rang, har rang ki 1 darjan', `Sath mein: ${beside}`] });
/** As he counted them from the photo sheets: how many, of what, the colours or what is in a set, and what lies beside them. */
const counted = (name: string, count: string, bangles: string, more: string, beside = '', plus = ''): Box => ({ name, pack: count + plus, inside: [`${count} ${bangles}`, more, ...(beside ? [`Sath mein: ${beside}`] : [])] });
const METAL_TOO = ' + metal bangles', KAI_RANG = 'Kai rang';

/**
 * A price and a name of the new design that the database does not have yet: it is shared with the
 * live shop, so nothing is written there before this design goes live. The price applies while the
 * product still has its old one, the name while it still has its old name; once the admin has the
 * new ones, these lines do nothing and can go.
 */
type Until = { from: number; price: number; was: number; title?: string };

const KANCH = 'kaanch ki bangles', VELVET = 'velvet bangles';
const GLASS: Record<string, Box> = {
  vsc4IbWRrDO1kz2IGygZ: ten('Golden Silver', KANCH, 'golden, silver aur golden moti wali metal bangles'),
  WPbJ0espDZc5fqEBZEja: ten('Velvet Ghungroo', VELVET, 'golden aur silver ghungroo kangan, silver aur rangeen metal bangles'),
  kDCUTfgmjLsSg2PuMLSP: ten('Moti Kangan aur Tops', KANCH, '2 moti kangan, moti bangles, rangeen metal bangles aur 5 jori tops'),
  '1qABfsZcsw66eDYTmeMJ': ten('Laal Phool', KANCH, 'laal phoolon ka gajra aur bail, safed moti pin, 2 moti kangan', false),
  '1T2BYTBsgyw88m1UhoPT': ten('Necklace Set', KANCH, 'necklace aur earrings, laal moti bracelet, golden metal bangles'),
  viPEssg9r6M72zjcSMoV: ten('Ring aur Clip', KANCH, 'rings, hair clip aur pin, rangeen metal bangles'),
  '4IvjLG6PXhwmExSe0I0G': ten('Moti Golden', KANCH, 'moti bangles, golden kangan, golden, silver aur laal metal bangles'),
  jHsvs5C46CzAmoBNr89K: ten('Jamni Bali', KANCH, 'jamni baliyan, 2 moti kangan, silver, golden aur rangeen metal bangles'),
  hduQ4h9JM8XkoLSn3i4A: ten('Silver Kangan', KANCH, '2 silver kangan, golden kangan aur rangeen moti bracelet'),
  IZZhqv1V5MLRjoO1z48T: ten('Plain aur Moti Kangan', 'plain kaanch ki bangles', '2 moti kangan, silver aur golden ghungroo kangan'),
  '2uhMKw4wPOqs9iSGxCsw': ten('Haath Phool', KANCH, 'haath phool, laal nag ka zewar aur golden bracelet', false),
  snuIjJfa6dLY7VS8jc7j: counted('Velvet 20 Rang', '20 darjan', VELVET, '20 rang, har rang ki 1 darjan', 'moti kangan, moti bangles, golden aur silver metal bangles'),
  '16CbiM9CdxtvhszzGYGu': { name: 'Slim aur Kashmiri', pack: '12 darjan + 16 kashmiri', inside: ['12 darjan slim bangles', '16 kashmiri bangles'] },
  olyH0uP7w0c1OHqUCZvf: { name: 'Jelly aur Kashmiri', pack: '20 darjan + 8 kashmiri', inside: ['20 darjan jelly glass bangles', '8 kashmiri bangles', 'Kai rang'] },
  '5Zx0JhTAhX8MaCsn74lY': ten('Maroon Silver', KANCH, '2 moti kangan, golden aur silver kangan, silver, golden aur rangeen metal bangles'),
  jxDm3Lm02JHoHKc6vXnb: counted('Velvet Gift Box', '20 darjan', VELVET, KAI_RANG, 'moti kangan, moti bangles, silver aur golden metal bangles'),
  Mb4RDaZVnYar3JWDVfII: counted('Box aur Kangan', '20 darjan', VELVET, KAI_RANG, '2 silver kangan, 2 moti kangan, silver, golden aur moti wali metal bangles'),
  AcGF5wJWc9NF8aN7OAGx: counted('Gift Tray', '20 darjan', KANCH, '10 rang, har rang ki 2 darjan', 'moti aur silver kangan, rangeen aur golden metal bangles', METAL_TOO),
  '4oTwMV7kOBlcU9lridAe': { name: 'Moti Gajra Box', pack: '9 set', inside: ['9 set, 9 rang', 'Har set mein kaanch ki bangles, moti bangles aur moti gajra kangan'] },
  dyqlUy31c6NiuVMJRI1F: { name: 'Jelly Moti', pack: '10 set', inside: ['10 set', 'Har set mein kaanch ki bangles, moti bangles aur moti gajra kangan'] },
  kQ7ztQqiDnhfJURzZOww: { name: 'Moti Accent', pack: '10 set', inside: ['10 set jelly glass bangles', 'Har set mein moti bangles aur moti gajra kangan'] },
  YtvSg0ZwWaCWrtgAUPGN: { name: 'Velvet Gajra', pack: '10 set', inside: ['10 set, tokri mein', 'Har set mein kaanch ki bangles, moti bangles aur moti gajra kangan'] },
  nH4NgfzybnYUrB9ywB9g: ten('Glitter Box', 'glitter wali kaanch ki bangles', '2 moti kangan, moti bangles, golden, silver aur rangeen metal bangles'),
  VQMEVOnLLDjChzqDjH6g: ten('Rainbow Glitter', KANCH, 'golden, silver aur rangeen nag wali metal bangles'),
  S86xFnhlTj7qErUaOd8P: ten('Golden Ring Tray', KANCH, '2 golden ghungroo kangan, golden, silver aur rangeen metal bangles'),
  '6XbL9RRgHLUvjTMSs6jn': ten('Double Stack', VELVET, '2 silver kangan, rangeen moti bracelet, silver aur golden metal bangles'),
  Nna8vYSwNrxUwR4HL2DO: ten('Velvet aur Kara', VELVET, '2 moti kangan, moti bangles, rangeen nag ke karay, silver aur golden metal bangles'),
  P1NFTpEeKoaO7kIGOY9A: ten('Rainbow Gift Box', VELVET, 'rangeen nag, silver aur golden metal bangles'),
};
const PLAIN = 'metal bangles';
const METAL: Record<string, Box> = {
  AdwODGMZ8z89hgBqtFqU: { name: 'Waterproof Box', pack: '20 darjan', inside: ['20 darjan metal bangles', 'Har rang ke sath golden bangles'] },
  '1CpVKUjz5Gmvpk5l0bE7': counted('Matt Dhamaka', '18 darjan', PLAIN, KAI_RANG, 'moti kangan, moti bangles, golden, silver aur rangeen bangles', METAL_TOO),
  CCP6wolyukHoTOWmig3l: counted('Dhamaka 24 Darjan', '24 darjan', PLAIN, KAI_RANG, 'golden, silver aur moti kangan, moti bangles, nag wale karay', METAL_TOO),
  z2emHEFprYjXoxkgrbqp: counted('Matt aur Kangan', '12 darjan', PLAIN, KAI_RANG, 'moti kangan, moti bangles, golden aur silver bangles', METAL_TOO),
  Pmw2AVCrGdudzM23FPhO: { name: 'Pearl Style', pack: '20 set', inside: ['20 set', 'Har set mein metal aur moti wali bangles'] },
  rw6vhEsRS7n4339Dwi8N: { name: 'Pearl Gajra', inside: ['12 set', 'Har set mein metal bangles, golden karay aur moti gajra kangan'] },
  knu1JcMxQ0htKeDAEsuf: { name: 'Matt 12 Darjan' },
  '5krozpL4XhVQQB7K58QY': counted('Wooden Box', '12 set', PLAIN, KAI_RANG, 'har rang ke sath moti aur silver bangles, aur lakri ka box'),
  t9Bm6NStBkJQF1kuUO6M: { name: 'Party Tokri', inside: ['12 set, tokri mein', 'Har set mein fancy bangles aur moti, golden ya silver kangan'] },
  TTlLGdwMZCqBQNIbG0Cq: { name: 'Golden Border', inside: ['20 darjan metal bangles', 'Har rang ke sath golden phool wale kangan'] },
  ZL3PRhqpQJ1He2f6xWQ2: counted('Waterproof Mix', '24 darjan', PLAIN, KAI_RANG, 'moti aur golden kangan, moti bangles, golden, silver aur rangeen bangles'),
  wVo5HvzSPQKRLF1mgElp: counted('Plain Bundle', '18 darjan', PLAIN, KAI_RANG, 'silver, moti aur golden kangan, moti bangles, wavy aur nag wale karay', METAL_TOO),
  pxNfka4P7hDVHt2iyZbk: counted('Fancy aur Matt', '18 darjan', PLAIN, KAI_RANG, 'moti gajra set, golden, silver aur nag wale sets', METAL_TOO),
  LcznXpvmVnwOEnvCLlhy: counted('Plain Solid', '18 darjan', PLAIN, KAI_RANG, 'moti bangles, golden, silver aur rangeen nag wali bangles', METAL_TOO),
  VV0UWQyy5PeIgxPcFtlI: { name: 'Crystal 24 Darjan', inside: ['24 darjan metal bangles', 'Har rang ke sath golden bangles'] },
  O0tvKHvzjMUflFxu500A: { name: 'Fancy 24 Darjan', inside: ['24 darjan metal bangles', 'Har rang ke sath golden bangles'] },
  Xe9pbPmqPHOyFHkpoVhn: { name: 'Velvet 20 Darjan', inside: ['20 darjan velvet bangles', 'Kai rang'] },
  SDgNXytFIhUFNgpJETT8: { name: 'Plain Matt' },
  t76SK06fKLX65PCMENPV: { name: 'Bright Plain' },
  S5xa4cdxiCy5jWgmoLSr: { name: 'Plain 20 Darjan' },
  GRyGqBZZ21hmgaf5Ezis: { name: 'Matt Dot' },
  '8ChZ3HJOVZBr6Mu4o0AM': { name: 'Waterproof Dot' },
  leRPXCOyyoPuZYaM6aie: { name: 'Pearl Border', inside: ['9 set', 'Har set mein metal bangles aur kinare par moti bangles'] },
  jePpvwrmVf3gCHToljQK: counted('Rolls aur Kara', '12 set', PLAIN, KAI_RANG, 'moti kangan, moti bangles, golden, silver aur rangeen karay', METAL_TOO),
  oFaJN9wq2OHJcK1hUajY: { name: 'Gold Pearl', pack: 'Aadha packet, 6 set, 6 darjan', half: true, inside: ['6 set, 6 darjan', 'Dhaage wali bangles, golden kaam', 'Photo mein poora packet hai, ye aadha packet hai'] },
};

const deal = (title: string, from = 1210): Until => ({ from, price: 2000, was: 3000, title: `${title} Glass Deal Box` });
/** The names these still have in the database. */
const OLD_NAMES: Record<string, string> = {
  vsc4IbWRrDO1kz2IGygZ: 'Bright Pink Blue and Green Glass Bangles Gift Box',
  WPbJ0espDZc5fqEBZEja: 'Blue Red and Silver Glass Bangles Gift Tray',
  kDCUTfgmjLsSg2PuMLSP: 'Emerald Coral and Pink Glitter Glass Bangles Box',
  '1qABfsZcsw66eDYTmeMJ': 'Festive Rainbow Glass Bangles Gift Box with White Accessories',
  '1T2BYTBsgyw88m1UhoPT': 'Yellow Orange and Pink Glass Bangles Party Box',
  viPEssg9r6M72zjcSMoV: 'Burgundy Pink and Blue Glitter Glass Bangles Gift Box',
  '4IvjLG6PXhwmExSe0I0G': 'Turquoise Pink and Black Glitter Glass Bangles Gift Box',
  jHsvs5C46CzAmoBNr89K: 'Pink Turquoise and Maroon Glass Bangles Gift Tray',
  hduQ4h9JM8XkoLSn3i4A: 'Crimson Teal and Gold Glass Bangles Gift Tray',
  IZZhqv1V5MLRjoO1z48T: 'Purple Blue and Gold Rainbow Glass Bangles Gift Tray',
  '2uhMKw4wPOqs9iSGxCsw': 'Pastel Rainbow Glass Bangles Gift Box with Mint and Peach',
  snuIjJfa6dLY7VS8jc7j: 'Pastel Color Glass Bangles Gift Tray with Gold Accents',
  yDZOmedwGnq3mvFZJcfn: 'Emerald Red and Gold Glitter Glass Bangles Gift Tray',
  LcznXpvmVnwOEnvCLlhy: 'Colorful Solid Glass Bangles Roll Display on Green Grass',
};
/** The prices he gave for this shop, where one box alone can be ordered. */
const UNTIL: Record<string, Until> = {
  ...Object.fromEntries(Object.entries(GLASS).slice(0, 12).map(([id, box]) => [id, deal(box.name, id === '2uhMKw4wPOqs9iSGxCsw' ? 1100 : 1210)])),
  // The hidden copy of Moti Kangan aur Tops: an old cart or link must not get it at another price.
  yDZOmedwGnq3mvFZJcfn: deal('Moti Kangan aur Tops'),
  '16CbiM9CdxtvhszzGYGu': { from: 1210, price: 2000, was: 4000 },
  // Given by him on 2 Jan with the counts: into the 2,000 deal, and half a packet for 1,500.
  olyH0uP7w0c1OHqUCZvf: { from: 1210, price: 2000, was: 3000 },
  oFaJN9wq2OHJcK1hUajY: { from: 1640, price: 1500, was: 0 },
  // Saved as glass, but its own description and photo say metal. The price stays.
  LcznXpvmVnwOEnvCLlhy: { from: 3300, price: 3300, was: 0, title: 'Colorful Solid Metal Bangles' },
};

const ORDER = new Map([...Object.keys(GLASS), ...Object.keys(METAL)].map((id, index) => [id, index]));
/** One that was added in the admin later stands before these, because it is new. */
export const boxOrder = (id: string) => ORDER.get(id) ?? -1;

export function boxOf(id: string): (Box & { kind: BoxKind }) | undefined {
  if (GLASS[id]) return { ...GLASS[id], kind: 'glass' };
  if (METAL[id]) return { ...METAL[id], kind: 'metal' };
  return undefined;
}

const MADE = /^(.{2,40}?) (Glass|Metal) Deal Box\b/i, INSIDE = /^\s*Box mein:(.+)$/im;
/**
 * A deal box added in the admin: a glass or metal bangle whose name reads "Velvet 10 Rang Glass Deal
 * Box — 20 Dozen". What is in it stands in its text on a line "Box mein: one thing | the next".
 */
export function boxNamed(title: string, category: string, text: string): (Box & { kind: BoxKind }) | undefined {
  const found = MADE.exec(title);
  if (!found || !/^(?:glass bangles|metal bangles|ph metal deals)$/i.test(category)) return undefined;
  const inside = INSIDE.exec(text)?.[1].split('|').map((line) => line.trim()).filter(Boolean);
  return { name: found[1], kind: found[2].toLowerCase() as BoxKind, ...(inside?.length && { inside }) };
}
export const withoutInside = (text: unknown) => String(text ?? '').replace(INSIDE, '');

/** The new design's price, as long as the product still has its old one. */
export const untilSaved = (id: string, price: number) => (UNTIL[id]?.from === price && UNTIL[id].price !== price ? UNTIL[id] : undefined);
export const nameUntilSaved = (id: string, name: string) => (OLD_NAMES[id] && OLD_NAMES[id].toLowerCase() === name.trim().toLowerCase() ? UNTIL[id]?.title : undefined);
/** The saved text of this one still says 20 darjan; he counted 24, and so many are in its photo. */
export const textUntilSaved = (id: string, text: unknown) => (id === 'CCP6wolyukHoTOWmig3l' ? String(text ?? '').replace('20 darjan', '24 darjan') : text);
export const PRICED_IDS = Object.keys(UNTIL).filter((id) => UNTIL[id].price !== UNTIL[id].from);

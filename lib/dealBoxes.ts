import type { BoxKind } from './types';

/**
 * The deal boxes of the home page, in the order they stand there (Junaid, 2 Jan 2027). What kind a
 * box is goes by what lies in it, not by the category it was saved under. `name` is the short name
 * on the choices inside a box.
 */
type Box = { name: string; inside?: string; /** How much is in it, where the saved title does not say it. */ pack?: string };

/**
 * A price and a name of the new design that the database does not have yet: it is shared with the
 * live shop, so nothing is written there before this design goes live. They only apply while the
 * product still has its old price; once the admin has the new one, these lines do nothing and can go.
 */
type Until = { from: number; price: number; was: number; title?: string };

const TEN = '10 rang ki kaanch ki bangles';
const GLASS: Record<string, Box> = {
  vsc4IbWRrDO1kz2IGygZ: { name: 'Golden Silver', inside: `${TEN}, golden set, silver set aur golden moti set` },
  WPbJ0espDZc5fqEBZEja: { name: 'Velvet Ghungroo', inside: '10 rang ki velvet bangles, golden aur silver ghungroo kangan, silver aur rangeen set' },
  kDCUTfgmjLsSg2PuMLSP: { name: 'Moti Kangan aur Tops', inside: `${TEN}, moti kangan, moti bangles, rangeen set aur tops` },
  '1qABfsZcsw66eDYTmeMJ': { name: 'Laal Phool', inside: `${TEN}, laal phoolon ka set, safed moti pin aur moti kangan` },
  '1T2BYTBsgyw88m1UhoPT': { name: 'Necklace Set', inside: `${TEN}, necklace aur earrings, laal moti bracelet aur golden set` },
  viPEssg9r6M72zjcSMoV: { name: 'Ring aur Clip', inside: `${TEN}, rings, clip, hair pin aur rangeen set` },
  '4IvjLG6PXhwmExSe0I0G': { name: 'Moti Golden', inside: `${TEN}, moti set, golden set aur silver set` },
  jHsvs5C46CzAmoBNr89K: { name: 'Jamni Bali', inside: `${TEN}, jamni baliyan, moti kangan, silver aur rangeen set` },
  hduQ4h9JM8XkoLSn3i4A: { name: 'Silver Kangan', inside: `${TEN}, silver kangan, golden kangan aur rangeen moti bracelet` },
  IZZhqv1V5MLRjoO1z48T: { name: 'Plain aur Moti Kangan', inside: '10 rang ki plain kaanch ki bangles, moti kangan, silver aur golden kangan' },
  '2uhMKw4wPOqs9iSGxCsw': { name: 'Haath Phool', inside: `${TEN}, haath phool, laal nag ki ring aur golden bracelet` },
  snuIjJfa6dLY7VS8jc7j: { name: 'Velvet 20 Rang', inside: '20 rang ki velvet bangles, golden kangan aur moti kangan' },
  '16CbiM9CdxtvhszzGYGu': { name: 'Slim aur Kashmiri', pack: '12 darjan + 16 kashmiri', inside: '12 darjan slim bangles aur 16 kashmiri, jaisa photo mein hai' },
  '5Zx0JhTAhX8MaCsn74lY': { name: 'Maroon Silver' },
  olyH0uP7w0c1OHqUCZvf: { name: 'Golden Trim' },
  jxDm3Lm02JHoHKc6vXnb: { name: 'Gift Box, 20 rang' },
  Mb4RDaZVnYar3JWDVfII: { name: 'Box aur Kangan' },
  AcGF5wJWc9NF8aN7OAGx: { name: 'Gift Tray' },
  '4oTwMV7kOBlcU9lridAe': { name: 'Moti Gajra Box' },
  dyqlUy31c6NiuVMJRI1F: { name: 'Jelly Moti' },
  kQ7ztQqiDnhfJURzZOww: { name: 'Moti Accent' },
  YtvSg0ZwWaCWrtgAUPGN: { name: 'Velvet Gajra' },
  nH4NgfzybnYUrB9ywB9g: { name: 'Glitter Box' },
  VQMEVOnLLDjChzqDjH6g: { name: 'Rainbow Glitter' },
  S86xFnhlTj7qErUaOd8P: { name: 'Golden Ring Tray' },
  '6XbL9RRgHLUvjTMSs6jn': { name: 'Double Stack' },
  Nna8vYSwNrxUwR4HL2DO: { name: 'Velvet aur Kara' },
  P1NFTpEeKoaO7kIGOY9A: { name: 'Rainbow Gift Box' },
};
const METAL: Record<string, Box> = {
  AdwODGMZ8z89hgBqtFqU: { name: 'Waterproof Box' },
  '1CpVKUjz5Gmvpk5l0bE7': { name: 'Matt Dhamaka' },
  fdjFxM4miXaFL2vuTNaB: { name: 'Plain aur Kangan' },
  z2emHEFprYjXoxkgrbqp: { name: 'Matt aur Kangan' },
  Pmw2AVCrGdudzM23FPhO: { name: 'Pearl Style' },
  rw6vhEsRS7n4339Dwi8N: { name: 'Pearl Gajra' },
  knu1JcMxQ0htKeDAEsuf: { name: 'Matt 12 Darjan' },
  '5krozpL4XhVQQB7K58QY': { name: 'Wooden Box' },
  t9Bm6NStBkJQF1kuUO6M: { name: 'Party Tokri' },
  TTlLGdwMZCqBQNIbG0Cq: { name: 'Golden Border' },
  ZL3PRhqpQJ1He2f6xWQ2: { name: 'Waterproof Mix' },
  wVo5HvzSPQKRLF1mgElp: { name: 'Plain Bundle' },
  pxNfka4P7hDVHt2iyZbk: { name: 'Fancy aur Matt' },
  LcznXpvmVnwOEnvCLlhy: { name: 'Plain Solid' },
  VV0UWQyy5PeIgxPcFtlI: { name: 'Crystal 24 Darjan' },
  O0tvKHvzjMUflFxu500A: { name: 'Fancy 24 Darjan' },
  Xe9pbPmqPHOyFHkpoVhn: { name: 'Velvet 20 Darjan' },
  SDgNXytFIhUFNgpJETT8: { name: 'Plain Matt' },
  t76SK06fKLX65PCMENPV: { name: 'Bright Plain' },
  S5xa4cdxiCy5jWgmoLSr: { name: 'Plain 20 Darjan' },
  GRyGqBZZ21hmgaf5Ezis: { name: 'Matt Dot' },
  '8ChZ3HJOVZBr6Mu4o0AM': { name: 'Waterproof Dot' },
  leRPXCOyyoPuZYaM6aie: { name: 'Pearl Border' },
  jePpvwrmVf3gCHToljQK: { name: 'Rolls aur Kara' },
  oFaJN9wq2OHJcK1hUajY: { name: 'Gold Pearl' },
};

const deal = (title: string, from = 1210): Until => ({ from, price: 2000, was: 3000, title: `${title} Glass Deal Box` });
/** The prices he gave for this shop, where one box alone can be ordered. */
const UNTIL: Record<string, Until> = {
  ...Object.fromEntries(Object.entries(GLASS).slice(0, 12).map(([id, box]) => [id, deal(box.name, id === '2uhMKw4wPOqs9iSGxCsw' ? 1100 : 1210)])),
  // The hidden copy of Moti Kangan aur Tops: an old cart or link must not get it at another price.
  yDZOmedwGnq3mvFZJcfn: deal('Moti Kangan aur Tops'),
  '16CbiM9CdxtvhszzGYGu': { from: 1210, price: 2000, was: 4000 },
  // Saved as glass, but its own description and photo say metal. The price stays.
  LcznXpvmVnwOEnvCLlhy: { from: 3300, price: 3300, was: 0, title: 'Colorful Solid Metal Bangles' },
};

const ORDER = new Map([...Object.keys(GLASS), ...Object.keys(METAL)].map((id, index) => [id, index]));
export const boxOrder = (id: string) => ORDER.get(id) ?? ORDER.size;

export function boxOf(id: string): (Box & { kind: BoxKind }) | undefined {
  if (GLASS[id]) return { ...GLASS[id], kind: 'glass' };
  if (METAL[id]) return { ...METAL[id], kind: 'metal' };
  return undefined;
}

/** The new design's price and name, as long as the product still has its old price. */
export const untilSaved = (id: string, price: number) => (UNTIL[id]?.from === price ? UNTIL[id] : undefined);

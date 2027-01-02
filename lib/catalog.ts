import { boxOf, nameUntilSaved, textUntilSaved, untilSaved } from './dealBoxes';
import { photoUrl } from './images';
import { photoRatio } from './photoRatios';
import { factsOf, fullName, typedPack } from './details';
import { sizeInfo, sizeOrder } from './sizes';
import { cleanDescription, cleanTitle, slugify } from './text';
import type { Card, Category, Option, Photo, Product, Settings } from './types';
import { DELIVERY_CHARGE, FREE_DELIVERY_FROM } from './delivery';

/* eslint-disable @typescript-eslint/no-explicit-any -- rows come from a schemaless jsonb payload */
type Row = Record<string, any>;

export type DealPrices = Map<string, { price: number; was: number }>;

const amount = (value: unknown) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const isWholesale = (row: Row) =>
  row.isWholesale === true || /wholesale/i.test(String(row.category ?? '')) || /wholesale/i.test(String(row.categoryId ?? ''));

/**
 * Kinds this shop has stopped showing (Junaid, 1 Jan 2027). Their rows stay in the database and in
 * the admin; they are only left out of everything a customer sees. Remove a name here to bring it back.
 */
export const LEFT_OUT = ['jewellery-bangles', 'watches', 'ladies-handbags', 'makeup'];
export const isShown = (row: Row) => !LEFT_OUT.includes(slugify(String(row.category ?? '')));

/**
 * The same thing saved twice: same photo, price, sizes and pack. Only the second one is shown, and
 * the page of the first leads to it (Junaid, 2 Jan 2027: nothing twice). No row is touched.
 */
export const COPY_OF: Record<string, string> = {
  yDZOmedwGnq3mvFZJcfn: 'kDCUTfgmjLsSg2PuMLSP', // glass deal box, moti kangan aur tops
  g2OlV9L800rWiVIWyvL6: 'rw6vhEsRS7n4339Dwi8N', // pearl gajra metal box, 12 set
  '1gwWL55dKrbHOmQtSaI9': 'vWoDOcghIw0RLg0qyBsz', // pearl drop necklace
  TN7Dd1nQ7IWvM8AuOdFW: '59zDi9P4zbC9cXc2COg4', // black clover locket
  l5wGWTIK3Q6YWV2Nk9rd: 'mKAvJ7MGIJ1ob25UbuW6', // white clover necklace
  M1X9eFwnIkTFGM0chmxq: '6c0GORBO7guyhisg3CVV', // black stone bridal necklace
};

/**
 * Taken off by Junaid on 2 Jan 2027: the same photo as another product at another price or under
 * another name. The page leads to the one he kept, and an old cart can no longer order it.
 */
export const TAKEN_OFF: Record<string, string> = {
  Drk9zpU2DWWFfXWcKYrY: 'X1QOfuf1f1ov6s3pvBNk', // PH-208, PH-15 stays
  '0e48NO2aqrtMfpPXV3WT': 'jePpvwrmVf3gCHToljQK', // PH-3, PH-167 stays
  mVkNKh2OawhAdQOciYtG: 'jePpvwrmVf3gCHToljQK', // PH-41, PH-167 stays
  fdjFxM4miXaFL2vuTNaB: 'CCP6wolyukHoTOWmig3l', // PH-171, PH-9 stays
  z9b49tuEZXc1ob0Wxbcy: '1CpVKUjz5Gmvpk5l0bE7', // PH-178, PH-7 stays
  yBsNVxZiJK4sj4OIowc0: 'z2emHEFprYjXoxkgrbqp', // PH-166, PH-6 stays
  '2gXLlPpCa7JKvRNeSPIi': 'knu1JcMxQ0htKeDAEsuf', // PH-165, PH-2 stays
  eDVlWx7PtmJACVLCKROs: 'dDWcDSTwcXqLWRmG2tkN', // PH-243, PH-242 stays
  SfRNo0SCdS55W1MyKqrb: 'dDWcDSTwcXqLWRmG2tkN', // PH-244, PH-242 stays
  xsXuUCWCMeF3qxJiUN7I: 'RCk2KDqBJpNNNoGb5MZy', // PH-417, PH-303 stays
  LaCB9PNND6TuKGMEmixL: 'HqpqSo9R5K5kgRFFgAN7', // PH-228, PH-211 stays
};
/** The product that is shown in place of this one, if any. */
export const shownFor = (id: string): string | undefined => COPY_OF[id] ?? TAKEN_OFF[id];

/** How long a product carries the NEW tag. */
const NEW_DAYS = 45;

export const isLive = (row: Row) =>
  row.active !== false && row.published !== false && row.bogoPreviewOnly !== true && !isWholesale(row);

/** Mega Deal list from settings. The deal price is the price the customer pays. */
export function dealPrices(settings: Row): DealPrices {
  const deals: DealPrices = new Map();
  const show = settings.glassDealShowcase;
  if (!show || show.enabled === false) return deals;
  for (const item of Array.isArray(show.items) ? show.items : []) {
    const price = amount(item?.dealPrice);
    if (item?.productId && price > 0) deals.set(String(item.productId), { price, was: amount(item.referencePrice) });
  }
  return deals;
}

function photoShape(row: Row, url: string) {
  const size = row.photoSizes?.[url];
  if (Array.isArray(size) && size[0] > 0 && size[1] > 0) return size[0] / size[1];
  return photoRatio(url);
}

export function toProduct(row: Row, deals: DealPrices): Product {
  const id = String(row.id);
  const saved = deals.get(id);
  // A price he has looked at himself in the admin (the page "Baqi") is never changed here.
  const next = row.priceChecked === true ? undefined : untilSaved(id, saved?.price ?? amount(row.price));
  const deal = next ?? saved;
  const base = deal?.price ?? amount(row.price);
  const was = deal ? deal.was : amount(row.originalPrice);

  const seen = new Set<string>();
  const options: Option[] = [];
  for (const variant of Array.isArray(row.variantMatrix) ? row.variantMatrix : []) {
    if (variant?.active === false || variant?.hidden === true) continue;
    const color = String(variant?.color ?? '').trim();
    const size = String(variant?.size ?? '').trim();
    const key = `${color}|${size}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const info = sizeInfo(size);
    options.push({
      color,
      size,
      short: info.short,
      hint: info.hint,
      price: deal?.price ?? (amount(variant.price) || base),
      stock: variant.stock === undefined || variant.stock === null || variant.stock === '' ? 99 : amount(variant.stock),
      photo: photoUrl(variant.imageUrl),
    });
  }
  options.sort((a, b) => sizeOrder(a.short) - sizeOrder(b.short));

  const urls = new Set<string>();
  for (const url of [row.imageUrl, ...(Array.isArray(row.images) ? row.images : []), ...options.map((option) => option.photo)]) {
    const clean = photoUrl(typeof url === 'string' ? url : url?.url);
    if (clean) urls.add(clean);
  }
  const photos: Photo[] = [...urls].map((url) => ({ url, ratio: photoShape(row, url) }));

  const written = nameUntilSaved(id, String(row.title || row.name || '')) ?? cleanTitle(row.title || row.name);
  const category = String(row.category ?? '').trim();
  const facts = factsOf(written, String(row.description ?? ''));
  const box = boxOf(id);
  if (box?.pack) Object.assign(facts, { pack: box.pack, count: '' });
  // What the owner typed in the admin stands above everything that was read off the old texts.
  const typed = typedPack(row.pack);
  if (typed) Object.assign(facts, typed);
  const listed = box && (box.inside ?? (facts.pack ? [`${facts.pack} ${box.kind} bangles`, 'Kai rang'] : []));
  const COUNT = /^\d+ (?:darjan|set)\b/;
  const inside = typed && listed ? (COUNT.test(listed[0] ?? '') && !box?.half ? [listed[0].replace(COUNT, typed.pack), ...listed.slice(1)] : [typed.pack, ...(box?.half ? [] : listed)]) : listed ?? [];
  return {
    id,
    title: fullName(written, category, facts),
    category,
    facts,
    price: base,
    was: was > base ? was : 0,
    deal: Boolean(saved ?? next?.was),
    ...(box && { box: { kind: box.kind, name: box.name, inside, ...(box.half && !typed && { half: true }) } }),
    photo: photos[0]?.url ?? '',
    ratio: photos[0]?.ratio ?? 1,
    sizes: [...new Set(options.filter((option) => option.stock > 0 && option.short).map((option) => option.short))],
    options,
    stock: options.length ? options.reduce((sum, option) => sum + Math.max(0, option.stock), 0) : row.stock === undefined || row.stock === null ? 99 : amount(row.stock),
    fresh: Date.now() - Date.parse(String(row.createdAt ?? '')) < NEW_DAYS * 86_400_000,
    addedAt: String(row.createdAt ?? ''),
    description: cleanDescription(textUntilSaved(id, row.description)),
    photos,
  };
}

export function toCard({ description: _description, photos, ...card }: Product): Card {
  return photos.length > 1 ? { ...card, photos } : card;
}

const sameCategory = (a: string, b: string) => slugify(a) === slugify(b);

export function toCategories(rows: Row[], cards: Card[]): Category[] {
  const categories = rows
    .filter((row) => row.active !== false && !/wholesale/i.test(String(row.title ?? row.name ?? '')))
    .map((row): Category => {
      const name = String(row.title || row.name || '').trim();
      const title = name.charAt(0).toUpperCase() + name.slice(1);
      return {
        id: String(row.id),
        title,
        slug: slugify(title),
        // Old category pictures are a mix of cut and dead files; only one chosen in the new admin is used.
        photo: row.coverChosen === true ? photoUrl(row.imageUrl) : '',
        order: amount(row.sortOrder ?? row.order ?? 999),
        hidden: row.hiddenOnHome === true,
        count: cards.filter((card) => sameCategory(card.category, title)).length,
      };
    })
    .filter((category) => category.title && !LEFT_OUT.includes(category.slug));
  // The same name twice is one category for the customer.
  const unique = [...new Map(categories.map((category) => [category.slug, category])).values()];
  return unique.sort((a, b) => a.order - b.order || b.count - a.count);
}

export const inCategory = (card: Card, slug: string) => slugify(card.category) === slug;

export function toSettings(docs: Row): Settings {
  const main: Row = { ...(docs.general ?? {}), ...(docs.main ?? {}) };
  const policy: Row = docs.policy ?? {};
  const contact: Row = docs.contact ?? {};
  const free = main.freeDelivery ?? {};
  const announcement = String(docs.main?.announcementText ?? '').trim();
  return {
    whatsapp: String(contact.whatsappNumber || main.whatsappNumber || '923035958676').replace(/\D/g, ''),
    address: String(contact.physicalAddress ?? '').trim(),
    announcement,
    delivery: {
      charge: main.deliveryCharge === undefined ? DELIVERY_CHARGE : amount(main.deliveryCharge),
      freeFrom: free.enabled === false ? 0 : amount(free.itemThreshold) || FREE_DELIVERY_FROM,
    },
    rod: main.show3dRod === true,
    policies: {
      returns: tidy(policy.returnPolicy),
      privacy: tidy(policy.privacyPolicy),
      terms: tidy(main.storePolicyInfo),
    },
  };
}

/** Saved policy texts end in a stray quote and still mention the old wholesale section. */
function tidy(value: unknown) {
  return String(value ?? '')
    .split('\n')
    .map((line) => line.trim().replace(/^"|"$/g, ''))
    .filter((line) => line && !/^wholesale/i.test(line))
    .join('\n');
}

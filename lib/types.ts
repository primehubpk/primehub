/** One buyable option of a product (a size, a colour, or both). */
export type Option = {
  /** Exact stored labels: the order keeps these so the packer reads the same words as before. */
  color: string;
  size: string;
  /** Short label for the chip, e.g. "2.6". */
  short: string;
  /** Plain hint for the customer, e.g. "Sawa 2, regular". */
  hint: string;
  price: number;
  stock: number;
  photo: string;
  /** Where this colour stands in the photo, when one photo shows several (lib/setColours.ts). */
  spot?: [left: number, top: number, width: number, height: number];
};

/** What the shop has written about a product, in short lines. An empty one was never written. */
export type Facts = { pack: string; count: string; material: string; colors: string; use: string; box: string };

export type Photo = { url: string; ratio: number };

export type BoxKind = 'glass' | 'metal';

/** Everything a product card needs. Kept small: a list of these is sent to phones. */
export type Card = {
  id: string;
  title: string;
  category: string;
  price: number;
  /** Old price, only when it is really higher. */
  was: number;
  deal: boolean;
  /** Came in during the last weeks. */
  fresh: boolean;
  photo: string;
  ratio: number;
  /** Short size labels in stock, ladies then kids order. */
  sizes: string[];
  /** Exact options, so a card can add to cart without another request. */
  options: Option[];
  stock: number;
  addedAt: string;
  facts: Facts;
  /** All photos, only when there is more than one. */
  photos?: Photo[];
  /** A deal box: its kind, its short name among the boxes of that kind, and what is in it. */
  box?: { kind: BoxKind; name: string; inside: string[]; half?: boolean };
  /** What it is a choice of beside others: the kangan sets, or one design in its colours (lib/families.ts). */
  family?: { key: string; name: string };
  /** Its place in the list of looks, and the places of the designs that look most like it (see lib/alike.ts). */
  look?: string;
  near?: string;
};

export type Product = Card & { description: string; photos: Photo[] };

export type Category = {
  id: string;
  title: string;
  slug: string;
  photo: string;
  order: number;
  hidden: boolean;
  count: number;
};

export type Settings = {
  whatsapp: string;
  address: string;
  announcement: string;
  delivery: { charge: number; freeFrom: number };
  /** The turning 3D rod on the home page; the owner switches it on in the admin. */
  rod: boolean;
  policies: { returns: string; privacy: string; terms: string };
};

export type CartLine = {
  id: string;
  color: string;
  size: string;
  qty: number;
};

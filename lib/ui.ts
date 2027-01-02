'use client';

import { create } from 'zustand';
import { useCart } from './cart';
import { noteFor } from './options';
import { track } from './track';
import type { Card, Option } from './types';

type Added = { card: Card; option: Option | null; note: string; at: number };

/** An open design, with the photo or size that was tapped on the way to it and the row its arrows walk through. */
export type Picked = { card: Card; photo?: string; size?: string; among?: Card[]; onMove?: (card: Card) => void; key: number };

type UiState = {
  /** Open designs, the newest on top: a similar design opens over the one before, and back returns to that. */
  picked: Picked[];
  /** The design whose black details card is open over the page. */
  details: Card | null;
  /** The product a question is being written about. */
  asking: Card | null;
  /** The question she tapped, already written in it. */
  askWords: string;
  /** The guide to the sizes. */
  guide: boolean;
  /** What stands in the search box at the top; the shop page follows it. */
  query: string;
  added: Added | null;
  photoSearch: boolean;
  setPhotoSearch: (open: boolean) => void;
  hideAdded: () => void;
};

export const useUi = create<UiState>()((set) => ({
  picked: [],
  details: null,
  asking: null,
  askWords: '',
  guide: false,
  query: '',
  added: null,
  photoSearch: false,
  setPhotoSearch: (photoSearch) => set({ photoSearch }),
  hideAdded: () => set({ added: null }),
}));

/** Opens the question sheet for a design. */
export const askAbout = (card: Card, askWords = '') => useUi.setState({ asking: card, askWords });

let boxes = 0;
/** Opens a design: photo, name, price, sizes and cart button together, then its details and designs like it. */
export const openOrder = (card: Card, from: Omit<Picked, 'card' | 'key'> = {}) => useUi.setState((state) => ({ picked: [...state.picked, { card, ...from, key: boxes += 1 }] }));
export const closeOrder = () => useUi.setState((state) => ({ picked: state.picked.slice(0, -1) }));

/** The one way anything enters the cart. */
export function addToCart(card: Card, option: Option | null, qty = 1) {
  const note = noteFor(card.options, option);
  useCart.getState().add(card, option, note, qty);
  useUi.setState({ picked: [], details: null, added: { card, option, note, at: Date.now() } });
  track('AddToCart', [{ id: card.id, price: option?.price ?? card.price, qty }]);
}

/** Adds at once when there is nothing to choose, otherwise opens the order box. */
export function quickAdd(card: Card, photo?: string) {
  if (card.options.length > 1) openOrder(card, { photo });
  else addToCart(card, card.options[0] ?? null);
}

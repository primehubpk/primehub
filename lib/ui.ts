'use client';

import { create } from 'zustand';
import { useCart } from './cart';
import { noteFor } from './options';
import { track } from './track';
import type { Card, Option } from './types';

type Added = { card: Card; option: Option | null; note: string; at: number };

export type Opened = { card: Card; among: Card[]; onMove?: (card: Card) => void; /** The variant's photo to begin with. */ photo?: string };
/** An open order box, with the photo or size that was tapped on the way to it. */
export type Picked = { card: Card; photo?: string; size?: string; key: number };

type UiState = {
  /** Order boxes, the newest on top: a similar design opens over the one before, and back returns to that. */
  picked: Picked[];
  /** The design whose large photo is open, with the row of designs its arrows walk through. */
  details: Opened | null;
  /** The product a question is being written about. */
  asking: Card | null;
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
  query: '',
  added: null,
  photoSearch: false,
  setPhotoSearch: (photoSearch) => set({ photoSearch }),
  hideAdded: () => set({ added: null }),
}));

export const openDesign = (card: Card, among: Card[] = [card], onMove?: (card: Card) => void, photo?: string) => useUi.setState({ details: { card, among, onMove, photo } });

let boxes = 0;
/** Opens the order box of a design: photo, details, sizes and the cart button. */
export const openOrder = (card: Card, from: { photo?: string; size?: string } = {}) => useUi.setState((state) => ({ picked: [...state.picked, { card, ...from, key: boxes += 1 }] }));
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

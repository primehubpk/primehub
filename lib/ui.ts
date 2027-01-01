'use client';

import { create } from 'zustand';
import { useCart } from './cart';
import { noteFor } from './options';
import { track } from './track';
import type { Card, Option } from './types';

type Added = { card: Card; option: Option | null; note: string; at: number };

export type Opened = { card: Card; among: Card[]; onMove?: (card: Card) => void; /** Hanging on the rod, or as one large photo. */ look?: 'photo' };

type UiState = {
  picking: Card | null;
  /** The design whose card is open, with the row of designs its arrows walk through. */
  details: Opened | null;
  /** The product a question is being written about. */
  asking: Card | null;
  /** What stands in the search box at the top; the shop page follows it. */
  query: string;
  added: Added | null;
  photoSearch: boolean;
  pick: (card: Card | null) => void;
  setPhotoSearch: (open: boolean) => void;
  hideAdded: () => void;
};

export const useUi = create<UiState>()((set) => ({
  picking: null,
  details: null,
  asking: null,
  query: '',
  added: null,
  photoSearch: false,
  pick: (picking) => set({ picking }),
  setPhotoSearch: (photoSearch) => set({ photoSearch }),
  hideAdded: () => set({ added: null }),
}));

export const openDesign = (card: Card, among: Card[] = [card], onMove?: (card: Card) => void, look?: 'photo') => useUi.setState({ details: { card, among, onMove, look } });

/** The one way anything enters the cart. */
export function addToCart(card: Card, option: Option | null, qty = 1) {
  const note = noteFor(card.options, option);
  useCart.getState().add(card, option, note, qty);
  useUi.setState({ picking: null, details: null, added: { card, option, note, at: Date.now() } });
  track('AddToCart', [{ id: card.id, price: option?.price ?? card.price, qty }]);
}

/** Adds at once when there is only one option, otherwise asks for the size. */
export function quickAdd(card: Card) {
  if (card.options.length > 1) useUi.getState().pick(card);
  else addToCart(card, card.options[0] ?? null);
}

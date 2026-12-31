'use client';

import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Card, CartLine, Option } from './types';

/** A cart line also remembers what the customer saw, so the cart opens without waiting. */
export type SavedLine = CartLine & { title: string; price: number; photo: string; ratio: number; short: string; note: string };

export const lineKey = (line: Pick<CartLine, 'id' | 'color' | 'size'>) => `${line.id}|${line.color}|${line.size}`;

type CartState = {
  lines: SavedLine[];
  add: (card: Card, option: Option | null, note: string, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  clear: () => void;
};

export const useCart = create<CartState>()(persist((set) => ({
  lines: [],
  add: (card, option, note, qty = 1) => {
    // A very quick first tap must not write over a cart that is still being read.
    if (!useCart.persist.hasHydrated()) void useCart.persist.rehydrate();
    set((state) => {
      const line: SavedLine = {
        id: card.id,
        color: option?.color ?? '',
        size: option?.size ?? '',
        qty,
        title: card.title,
        price: option?.price ?? card.price,
        photo: option?.photo || card.photo,
        ratio: card.ratio,
        short: option?.short ?? '',
        note,
      };
      const key = lineKey(line);
      const old = state.lines.find((item) => lineKey(item) === key);
      return {
        lines: old
          ? state.lines.map((item) => (item === old ? { ...line, qty: Math.min(50, old.qty + qty) } : item))
          : [...state.lines, line],
      };
    });
  },
  setQty: (key, qty) => set((state) => ({
    lines: qty < 1
      ? state.lines.filter((line) => lineKey(line) !== key)
      : state.lines.map((line) => (lineKey(line) === key ? { ...line, qty: Math.min(50, qty) } : line)),
  })),
  clear: () => set({ lines: [] }),
}), { name: 'primehub-cart-v3', skipHydration: true }));

/** False on the server and until the saved cart has been read, so an empty cart never flashes. */
export const useCartReady = () => useSyncExternalStore(
  (changed) => useCart.persist.onFinishHydration(changed),
  () => useCart.persist.hasHydrated(),
  () => false,
);

export const pieces = (lines: CartLine[]) => lines.reduce((sum, line) => sum + line.qty, 0);
export const subtotal = (lines: SavedLine[]) => lines.reduce((sum, line) => sum + line.qty * line.price, 0);

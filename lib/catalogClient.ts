'use client';

import type { Card } from './types';

let request: Promise<Card[]> | null = null;
let ready: Card[] | null = null;

/** The full list if this visit has fetched it already. */
export const cardsNow = () => ready;

/** The full list, fetched once per visit and only when a filter, a search or "more" needs it. */
export function loadCards() {
  request ??= fetch('/api/catalog')
    .then((response) => {
      if (!response.ok) throw new Error('catalog');
      return response.json() as Promise<{ cards: Card[] }>;
    })
    .then((data) => (ready = data.cards))
    .catch((error) => { request = null; throw error; });
  return request;
}

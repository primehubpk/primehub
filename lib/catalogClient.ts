'use client';

import type { Card } from './types';

let request: Promise<Card[]> | null = null;

/** The full list, fetched once per visit and only when a filter, a search or "more" needs it. */
export function loadCards() {
  request ??= fetch('/api/catalog')
    .then((response) => {
      if (!response.ok) throw new Error('catalog');
      return response.json() as Promise<{ cards: Card[] }>;
    })
    .then((data) => data.cards)
    .catch((error) => { request = null; throw error; });
  return request;
}

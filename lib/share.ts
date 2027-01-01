'use client';

import { productPath, SITE_URL } from './site';
import { rupees } from './text';
import type { Card } from './types';

/** The phone's own share window; where there is none, WhatsApp. */
export async function shareDesign(card: Card) {
  const url = SITE_URL + productPath(card.id), text = `${card.title}, ${rupees(card.price)}`;
  if (navigator.share) { await navigator.share({ title: card.title, text, url }).catch(() => undefined); return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`, '_blank', 'noopener');
}

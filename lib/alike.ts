import 'server-only';
import data from './alike.json' with { type: 'json' };
import type { Card } from './types';

const places = new Map(data.ids.map((id, index) => [id, index]));

/** Gives a card the designs that look like it. A design newer than the list goes by its name and kind alone. */
export function withLooks<T extends Card>(card: T): T {
  const place = places.get(card.id);
  return place === undefined ? card : { ...card, look: place.toString(36).padStart(2, '0'), near: data.near[place] };
}

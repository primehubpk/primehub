'use client';

/** The Meta pixel: same id and event names as before, so the ad history carries on. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1445705320818675';

type Pixel = ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown; callMethod?: (...args: unknown[]) => void };

declare global {
  interface Window {
    fbq?: Pixel;
    _fbq?: Pixel;
  }
}

export type EventItem = { id: string; price: number; qty?: number };
type EventName = 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'Search';

export function track(name: EventName, items: EventItem[], options: { eventId?: string; query?: string; value?: number } = {}) {
  try {
    const value = options.value ?? items.reduce((sum, item) => sum + item.price * (item.qty ?? 1), 0);
    const eventId = options.eventId ?? crypto.randomUUID();
    window.fbq?.('trackSingle', META_PIXEL_ID, name, {
      ...(items.length ? {
        content_type: 'product',
        content_ids: items.map((item) => item.id),
        contents: items.map((item) => ({ id: item.id, quantity: item.qty ?? 1, item_price: item.price })),
        num_items: items.reduce((sum, item) => sum + (item.qty ?? 1), 0),
        value,
        currency: 'PKR',
      } : {}),
      ...(options.query ? { search_string: options.query } : {}),
    }, { eventID: eventId });
  } catch {
    // Ad tracking must never stop a customer.
  }
}

'use client';

/** Meta and TikTok pixels: same ids and event names as before, so the ad history carries on. */
export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '1445705320818675';
export const TIKTOK_PIXEL_ID = 'DANU2LRC77U5PB600R4G';

type Pixel = ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown; callMethod?: (...args: unknown[]) => void };

declare global {
  interface Window {
    fbq?: Pixel;
    _fbq?: Pixel;
    ttq?: { track?: (name: string, data?: object, options?: object) => void; page?: () => void };
  }
}

export type EventItem = { id: string; title: string; category?: string; price: number; qty?: number };
type EventName = 'ViewContent' | 'AddToCart' | 'InitiateCheckout' | 'Purchase' | 'Search';

const TIKTOK_NAME: Record<EventName, string> = {
  ViewContent: 'ViewContent', AddToCart: 'AddToCart', InitiateCheckout: 'InitiateCheckout', Purchase: 'PlaceAnOrder', Search: 'Search',
};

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
    window.ttq?.track?.(TIKTOK_NAME[name], {
      ...(items.length ? {
        contents: items.map((item) => ({ content_id: item.id, content_type: 'product', content_name: item.title, content_category: item.category, price: item.price, num_items: item.qty ?? 1 })),
        value,
        currency: 'PKR',
      } : {}),
      ...(options.query ? { search_string: options.query } : {}),
    }, { event_id: eventId });
  } catch {
    // Ad tracking must never stop a customer.
  }
}

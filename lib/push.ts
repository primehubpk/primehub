import type { Card } from './types';
import { rupees } from './text';

/** Two messages a day: a personal pick in the morning, something new or on offer in the evening. */
export type PushPeriod = 'morning' | 'evening';
export type PushContent = { title: string; body: string; path: string; imageUrl: string };
export type PushDevice = { lastOpenedAt?: string; lastOrderAt?: string; lastProductId?: string };

const DAY = 86_400_000;
export const SEND_HOUR: Record<PushPeriod, number> = { morning: 11, evening: 22 };

export const pakistanDay = (now: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(now);
export const pakistanHour = (now: Date) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', hourCycle: 'h23' }).format(now));

/** Changes every day and differs from phone to phone, but a retry on the same day gives the same pick. */
function turn(now: Date, device: string, options: number) {
  const day = Math.floor(Date.parse(pakistanDay(now)) / DAY);
  const seed = [...device].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  return (day + seed) % options;
}

export function choosePush(period: PushPeriod, now: Date, deviceId: string, device: PushDevice, cards: Card[]): PushContent | null {
  const live = cards.filter((card) => card.stock > 0);
  if (!live.length) return null;
  const make = (title: string, card: Card, tail: string): PushContent => ({
    title, body: `${card.title}, ${rupees(card.price)}. ${tail}`, path: `/product/${encodeURIComponent(card.id)}`, imageUrl: card.photo,
  });

  if (period === 'morning') {
    const opened = Date.parse(device.lastOpenedAt ?? '');
    const ordered = Date.parse(device.lastOrderAt ?? '');
    // Only people who used the app in the last day and a half, and never someone who has just ordered.
    if (!(now.getTime() - opened < 1.5 * DAY)) return null;
    if (ordered >= opened || now.getTime() - ordered < DAY) return null;
    const seen = live.find((card) => card.id === device.lastProductId);
    return seen
      ? make('Aap ki pasand abhi bhi hai', seen, 'Phir dekh lein.')
      : make('Aaj ki choori', live[turn(now, deviceId, live.length)], 'Badi photo mein dekhein.');
  }

  const fresh = live.filter((card) => now.getTime() - Date.parse(card.addedAt) < 7 * DAY);
  if (fresh.length) return make('Naye designs aa gaye', fresh[turn(now, deviceId, Math.min(8, fresh.length))], 'Pehle aap dekhein.');
  const deals = live.filter((card) => card.deal);
  return deals.length ? make('Mega Deal', deals[turn(now, deviceId, deals.length)], 'Kam qeemat par.') : null;
}

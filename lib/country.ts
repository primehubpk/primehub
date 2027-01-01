'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const COUNTRIES = [
  { code: 'PK', name: 'Pakistan', money: 'PKR' },
  { code: 'AE', name: 'UAE', money: 'AED' },
  { code: 'SA', name: 'Saudi Arabia', money: 'SAR' },
  { code: 'GB', name: 'UK', money: 'GBP' },
  { code: 'US', name: 'USA', money: 'USD' },
  { code: 'CA', name: 'Canada', money: 'CAD' },
  { code: 'AU', name: 'Australia', money: 'AUD' },
  { code: 'XX', name: 'Koi aur mulk', money: 'USD' },
] as const;

type Code = (typeof COUNTRIES)[number]['code'];
type State = { code: Code; rates: Record<string, number>; choose: (code: Code) => void };

/** The customer's country. Prices stay in rupees; abroad a rough amount in her own money stands beside them. */
export const useCountry = create<State>()(persist((set) => ({
  code: 'PK',
  rates: {},
  choose: (code) => { set({ code }); if (code !== 'PK') void loadRates(); },
}), { name: 'primehub-country', skipHydration: true, partialize: ({ code }) => ({ code }) as State }));

export const countryOf = (code: string) => COUNTRIES.find((item) => item.code === code) ?? COUNTRIES[0];

let asked = false;
export async function loadRates() {
  if (asked) return;
  asked = true;
  try {
    const response = await fetch('/api/rates');
    if (!response.ok) throw new Error(String(response.status));
    useCountry.setState({ rates: await response.json() });
  } catch { asked = false; }
}

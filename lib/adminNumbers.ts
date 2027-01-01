'use client';

import { create } from 'zustand';

/** Design numbers, filled only in the browser of the signed-in owner. Everyone else has an empty list. */
export const useNumbers = create<{ numbers: Record<string, number> | null }>()(() => ({ numbers: null }));

const MARK = 'primehub-owner';

/** Remembers that this browser belongs to the owner, so a customer's browser never even asks. */
export function markAdmin(signedIn: boolean) {
  try { if (signedIn) localStorage.setItem(MARK, '1'); else localStorage.removeItem(MARK); } catch { /* private browsing */ }
  if (signedIn) void loadNumbers(); else useNumbers.setState({ numbers: null });
}

export async function loadNumbers() {
  try {
    if (!localStorage.getItem(MARK)) return;
    const response = await fetch('/api/admin/numbers', { cache: 'no-store' });
    if (response.status === 401) { markAdmin(false); return; }
    if (response.ok) useNumbers.setState({ numbers: ((await response.json()) as { numbers: Record<string, number> }).numbers });
  } catch { /* the shop works without them */ }
}

/** "35", "#35" or "PH-35" typed by the owner. */
export const typedNumber = (words: string) => Number(/^(?:#|ph[- ]?)?(\d{1,5})$/i.exec(words.trim())?.[1]) || 0;

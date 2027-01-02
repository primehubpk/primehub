'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Mine = {
  /** Her own bangle size, e.g. "2.6"; empty until she says it. */
  size: string;
  /** Products opened lately, newest first. */
  seen: string[];
  /** What she searched for lately, newest first. */
  searched: string[];
  setSize: (size: string) => void;
  see: (id: string) => void;
  search: (words: string) => void;
};

/** What this phone remembers about its owner. It stays on the phone; nothing is sent anywhere. */
/** Reads what the phone saved before anything new is written over it. */
const ready = () => { if (!useMine.persist.hasHydrated()) void useMine.persist.rehydrate(); };

export const useMine = create<Mine>()(persist((set) => ({
  size: '',
  seen: [],
  searched: [],
  setSize: (size) => { ready(); set({ size }); },
  see: (id) => { ready(); set((state) => ({ seen: [id, ...state.seen.filter((item) => item !== id)].slice(0, 12) })); },
  // "choo" and then "choori" are one search: the longer one takes the place of its beginning.
  search: (words) => { const text = words.trim().toLowerCase(); if (text.length < 3) return; ready(); set((state) => ({ searched: [text, ...state.searched.filter((item) => !text.startsWith(item) && !item.startsWith(text))].slice(0, 6) })); },
}), { name: 'primehub-mine', skipHydration: true }));

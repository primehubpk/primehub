'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type Mine = {
  /** Her own bangle size, e.g. "2.6"; empty until she says it. */
  size: string;
  /** Products opened lately, newest first. */
  seen: string[];
  setSize: (size: string) => void;
  see: (id: string) => void;
};

/** What this phone remembers about its owner. It stays on the phone; nothing is sent anywhere. */
/** Reads what the phone saved before anything new is written over it. */
const ready = () => { if (!useMine.persist.hasHydrated()) void useMine.persist.rehydrate(); };

export const useMine = create<Mine>()(persist((set) => ({
  size: '',
  seen: [],
  setSize: (size) => { ready(); set({ size }); },
  see: (id) => { ready(); set((state) => ({ seen: [id, ...state.seen.filter((item) => item !== id)].slice(0, 12) })); },
}), { name: 'primehub-mine', skipHydration: true }));

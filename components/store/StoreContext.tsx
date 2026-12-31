'use client';

import { createContext, useContext } from 'react';
import type { DeliveryRule } from '@/lib/delivery';

type StoreInfo = { whatsapp: string; delivery: DeliveryRule };

const StoreContext = createContext<StoreInfo | null>(null);

export function StoreProvider({ value, children }: { value: StoreInfo; children: React.ReactNode }) {
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStoreInfo() {
  const info = useContext(StoreContext);
  if (!info) throw new Error('StoreProvider is missing.');
  return info;
}

'use client';

import { useState } from 'react';
import { useMine } from '@/lib/mine';
import { firstOption } from '@/lib/options';
import type { Option } from '@/lib/types';

/** The chosen option of one product: what the customer tapped, else her saved size, else the only choice. */
export function useChosen(options: Option[]) {
  const mySize = useMine((state) => state.size);
  const [picked, setPicked] = useState<Option | null>(null);
  return [picked ?? firstOption(options, mySize), setPicked] as const;
}

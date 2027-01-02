'use client';

import dynamic from 'next/dynamic';
import { useNumbers } from '@/lib/adminNumbers';

const EditMode = dynamic(() => import('./EditMode'), { ssr: false });

/** The owner's tools on the shop itself. They load only after the server has said that this browser is signed in. */
export default function OwnerTools({ lines }: { lines: string[] }) {
  const owner = useNumbers((state) => state.numbers !== null);
  return owner ? <EditMode lines={lines} /> : null;
}

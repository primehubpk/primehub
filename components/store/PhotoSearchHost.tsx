'use client';

import dynamic from 'next/dynamic';
import { useUi } from '@/lib/ui';

// The search tool is big, so its code is fetched only when someone opens it.
const PhotoSearch = dynamic(() => import('./PhotoSearch'), { ssr: false });

export default function PhotoSearchHost() {
  return useUi((state) => state.photoSearch) ? <PhotoSearch /> : null;
}

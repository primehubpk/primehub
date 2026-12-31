'use client';

import { useUi } from '@/lib/ui';

export default function OpenPhotoSearch({ className, children }: { className?: string; children: React.ReactNode }) {
  return <button type="button" className={className} onClick={() => useUi.getState().setPhotoSearch(true)}>{children}</button>;
}

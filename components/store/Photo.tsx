'use client';

import { useState } from 'react';
import { backupPhotoUrl, smallPhoto } from '@/lib/images';
import { useT } from './Lang';

type Props = {
  src: string;
  alt: string;
  /** Width / height of the real photo. The box takes this shape, so the photo is never cut. */
  ratio?: number;
  eager?: boolean;
  /** In its full size, for the opened design. Everywhere else the small copy is enough, where a photo has one. */
  full?: boolean;
  className?: string;
};

export default function Photo({ src, alt, ratio = 1, eager = false, full = false, className = '' }: Props) {
  const t = useT();
  // Tried in turn: the small copy, the photo itself, and the same file on the second address.
  const tries = [...new Set([full ? src : smallPhoto(src), src, backupPhotoUrl(src)])].filter(Boolean);
  const [failed, setFailed] = useState({ src, times: 0 });
  // A new photo in the same place starts clean.
  const now = tries[failed.src === src ? failed.times : 0];

  if (!now) {
    return (
      <span className={`grid w-full place-items-center bg-line/60 text-sm text-muted ${className}`} style={{ aspectRatio: ratio, '--ratio': ratio } as React.CSSProperties}>
        {t('Photo nahi khuli')}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- photos are ready-made webp files; Vercel's optimiser costs money
    <img
      src={now}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      draggable={false}
      onError={() => setFailed((before) => ({ src, times: before.src === src ? before.times + 1 : 1 }))}
      className={`block w-full bg-line/40 object-contain ${className}`}
      style={{ aspectRatio: ratio, '--ratio': ratio } as React.CSSProperties}
    />
  );
}

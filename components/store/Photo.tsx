'use client';

import { useState } from 'react';
import { backupPhotoUrl } from '@/lib/images';
import { useT } from './Lang';

type Props = {
  src: string;
  alt: string;
  /** Width / height of the real photo. The box takes this shape, so the photo is never cut. */
  ratio?: number;
  eager?: boolean;
  className?: string;
};

export default function Photo({ src, alt, ratio = 1, eager = false, className = '' }: Props) {
  const t = useT();
  const [state, setState] = useState<{ src: string; failed: boolean }>({ src, failed: false });
  // A new photo in the same place starts clean.
  const current = state.src === src || state.src === backupPhotoUrl(src) ? state : { src, failed: false };

  if (!current.src || current.failed) {
    return (
      <span className={`grid w-full place-items-center bg-line/60 text-sm text-muted ${className}`} style={{ aspectRatio: ratio, '--ratio': ratio } as React.CSSProperties}>
        {t('Photo nahi khuli')}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- photos are ready-made webp files; Vercel's optimiser costs money
    <img
      src={current.src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      draggable={false}
      onError={() => {
        const backup = backupPhotoUrl(current.src);
        setState(backup ? { src: backup, failed: false } : { src, failed: true });
      }}
      className={`block w-full bg-line/40 object-contain ${className}`}
      style={{ aspectRatio: ratio, '--ratio': ratio } as React.CSSProperties}
    />
  );
}

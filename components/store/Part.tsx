import type { Option } from '@/lib/types';

/** One colour of a photo that shows several: that part of the same picture, whole and in its own shape. */
export default function Part({ photo, spot: [left, top, width, height] }: { photo: string; spot: NonNullable<Option['spot']> }) {
  const long = Math.max(width, height);
  return (
    <span aria-hidden="true" className="grid aspect-square w-full place-items-center">
      <span className="relative block overflow-hidden rounded-[7px]" style={{ width: `${(width / long) * 100}%`, height: `${(height / long) * 100}%` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the photo that already stands on the page */}
        <img src={photo} alt="" loading="lazy" decoding="async" draggable={false} className="absolute max-w-none" style={{ width: `${10000 / width}%`, height: `${10000 / height}%`, left: `${(-left / width) * 100}%`, top: `${(-top / height) * 100}%` }} />
      </span>
    </span>
  );
}

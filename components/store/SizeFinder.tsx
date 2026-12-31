'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ALL_SIZES, sizeInfo } from '@/lib/sizes';

/** Inner width of each bangle in millimetres. Sizes are inches and sixteenths: 2.6 is 2 6/16", kids 8 is 1 8/16". */
const WIDTH_MM: Record<string, number> = { '8': 38.1, '10': 41.3, '12': 44.5, '2.2': 54, '2.4': 57.2, '2.6': 60.3, '2.8': 63.5 };

/** Bangles drawn inside one another at their true proportions; a tap lights one up. */
export default function SizeFinder({ counts }: { counts: Record<string, number> }) {
  const [size, setSize] = useState('2.6');
  const info = sizeInfo(size);
  const scale = 100 / 72;
  return (
    <section aria-labelledby="size-heading" className="wrap mt-16 md:mt-24">
      <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
        <div>
          <h2 id="size-heading" className="heading">Apna size pehchanein</h2>
          <p className="mt-2 max-w-md text-muted">Ghar ki koi choori scale par rakhein aur andar ki chaurai naapein. Neeche wohi number chunein.</p>
          <div role="radiogroup" aria-label="Size" className="mt-5 grid grid-cols-4 gap-2 sm:max-w-md">
            {ALL_SIZES.map((item) => (
              <button key={item} type="button" role="radio" aria-checked={item === size} onClick={() => setSize(item)} className={`chip px-2 ${item === size ? 'border-rani bg-rani text-white' : 'border-ink/25 bg-white hover:border-ink'}`}>{item}</button>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:gap-8 md:flex-col lg:flex-row">
          <svg viewBox="0 0 100 100" className="w-[min(72vw,300px)] shrink-0" role="img" aria-label={`Size ${size}, andar ki chaurai ${WIDTH_MM[size]} mm`}>
            {[...ALL_SIZES].reverse().map((item) => {
              const active = item === size;
              const r = (WIDTH_MM[item] * scale) / 2;
              // All bangles rest on the same line, the way they sit on a table.
              return <circle key={item} cx="50" cy={94 - r} r={r} fill="none" stroke={active ? '#D3145A' : '#D9C8D4'} strokeWidth={active ? 2.6 : 0.8} />;
            })}
            <line x1={50 - (WIDTH_MM[size] * scale) / 2} x2={50 + (WIDTH_MM[size] * scale) / 2} y1={94 - (WIDTH_MM[size] * scale) / 2} y2={94 - (WIDTH_MM[size] * scale) / 2} stroke="#25131F" strokeWidth=".5" strokeDasharray="1.6 1.4" />
            <text x="50" y={91 - (WIDTH_MM[size] * scale) / 2} textAnchor="middle" fontSize="6.4" fontWeight="700" fill="#25131F">{(WIDTH_MM[size] / 10).toFixed(1)} cm</text>
          </svg>
          <div className="text-center sm:text-left md:text-center lg:text-left" aria-live="polite">
            <p className="font-display text-4xl">{size}</p>
            <p className="mt-1 text-lg">{info.hint}</p>
            <Link href={`/shop?size=${size}`} className="btn-plum mt-4">{counts[size] ?? 0} cheezein dekhein</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

'use client';

import Link from 'next/link';
import { Check, Ruler } from 'lucide-react';
import { useState } from 'react';
import { useKept } from '@/lib/back';
import { useMine } from '@/lib/mine';
import { ALL_SIZES, sizeInfo, WIDTH_MM } from '@/lib/sizes';
import Measure from './Measure';
import { useT } from './Lang';

/** Bangles drawn inside one another at their true proportions; a tap lights one up. */
export default function SizeFinder({ counts }: { counts: Record<string, number> }) {
  const t = useT();
  const mine = useMine((state) => state.size);
  const [picked, setSize] = useKept('size', '');
  const [measuring, setMeasuring] = useState(false);
  const chosen = picked || mine;
  const size = chosen || '2.6';
  const info = sizeInfo(size);
  const scale = 100 / 72;
  return (
    <section aria-labelledby="size-heading" className="wrap mt-9 md:mt-16">
      <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
        <div>
          <h2 id="size-heading" className="heading lined">{t('Apna size pehchanein')}</h2>
          <p className="mt-2 max-w-md text-muted">{t('Ghar ki koi choori phone par rakhein, size khud nikal aayega. Phir har cheez par wohi size chuna hua milega.')}</p>
          <button type="button" onClick={() => setMeasuring(true)} className="btn-main mt-4"><Ruler size={20} aria-hidden="true" /> {t('Phone par choori naapein')}</button>
          <div role="radiogroup" aria-label={t('Size')} className="mt-5 grid grid-cols-4 gap-2 sm:max-w-md">
            {ALL_SIZES.map((item) => (
              <button key={item} type="button" role="radio" aria-checked={Boolean(chosen) && item === size} onClick={() => setSize(item)} className={`chip px-2 ${chosen && item === size ? 'border-mor bg-mor text-white' : 'border-ink/25 bg-white hover:border-ink'}`}>{item}</button>
            ))}
          </div>
        </div>
        {/* On a phone the picture comes once a size is tapped. */}
        <div className={`${picked ? 'flex' : 'hidden md:flex'} flex-col items-center gap-4 sm:flex-row sm:gap-8 md:flex-col lg:flex-row`}>
          <svg viewBox="0 0 100 100" className="w-[min(72vw,300px)] shrink-0" role="img" aria-label={t('Size {0}, andar ki chaurai {1} mm', size, WIDTH_MM[size])}>
            {[...ALL_SIZES].reverse().map((item) => {
              const active = item === size;
              const r = (WIDTH_MM[item] * scale) / 2;
              // All bangles rest on the same line, the way they sit on a table.
              return <circle key={item} cx="50" cy={94 - r} r={r} fill="none" stroke={active ? '#CF3458' : '#DECDC6'} strokeWidth={active ? 2.6 : 0.8} />;
            })}
            <line x1={50 - (WIDTH_MM[size] * scale) / 2} x2={50 + (WIDTH_MM[size] * scale) / 2} y1={94 - (WIDTH_MM[size] * scale) / 2} y2={94 - (WIDTH_MM[size] * scale) / 2} stroke="#1C1816" strokeWidth=".5" strokeDasharray="1.6 1.4" />
            <text x="50" y={91 - (WIDTH_MM[size] * scale) / 2} textAnchor="middle" fontSize="6.4" fontWeight="700" fill="#1C1816">{(WIDTH_MM[size] / 10).toFixed(1)} cm</text>
          </svg>
          <div className="text-center sm:text-start md:text-center lg:text-start" aria-live="polite">
            <p className="font-display text-4xl">{size}</p>
            <p className="mt-1 text-lg">{t(info.hint)}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start md:justify-center lg:justify-start">
              <Link href={`/shop?size=${size}`} className="btn-dark">{t('{0} cheezein dekhein', counts[size] ?? 0)}</Link>
              <button type="button" aria-pressed={mine === size} onClick={() => useMine.getState().setSize(mine === size ? '' : size)} className={`btn border ${mine === size ? 'border-mor bg-mor-wash text-mor' : 'border-ink/20 bg-white'}`}>{mine === size ? <><Check size={18} aria-hidden="true" /> {t('Mera size')}</> : t('Ye mera size hai')}</button>
            </div>
          </div>
        </div>
      </div>
      {measuring && <Measure onClose={() => setMeasuring(false)} onSize={setSize} />}
    </section>
  );
}

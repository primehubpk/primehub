'use client';

import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { ALL_SIZES, sizeInfo, WIDTH_MM } from '@/lib/sizes';
import { useMine } from '@/lib/mine';
import Sheet from './Sheet';
import { useT } from './Lang';

/** Every bank card and CNIC in the world has the same short side. */
const CARD_MM = 53.98;

/**
 * Measures a bangle on the phone itself. Screens differ, so a bank card or CNIC first tells how
 * many pixels one millimetre is; then the circle is made as wide as the bangle lying on it.
 */
export default function Measure({ onClose, onSize }: { onClose: () => void; onSize: (size: string) => void }) {
  const t = useT();
  const [step, setStep] = useState<1 | 2>(1);
  const [perMm, setPerMm] = useState(5.6);
  const [mm, setMm] = useState(58);
  const nearest = ALL_SIZES.reduce((best, size) => (Math.abs(WIDTH_MM[size] - mm) < Math.abs(WIDTH_MM[best] - mm) ? size : best), '2.6');
  const fits = Math.abs(WIDTH_MM[nearest] - mm) <= 2.4;

  const done = () => { useMine.getState().setSize(nearest); onSize(nearest); onClose(); };

  return (
    <Sheet
      title={step === 1 ? t('1. Pehle card rakhein') : t('2. Ab choori rakhein')}
      onClose={onClose}
      footer={step === 1
        ? <button type="button" className="btn-main w-full" onClick={() => setStep(2)}>{t('Barabar ho gaya')}</button>
        : <button type="button" className="btn-main w-full" disabled={!fits} onClick={done}>{fits ? t('Mera size {0} hai', nearest) : t('Is naap ka size nahi hota')}</button>}
    >
      <p className="text-[.95rem] leading-snug">
        {step === 1 ? t('Koi bank card ya CNIC khara kar ke yahan rakhein. Neeche se dabba utna hi chaura karein.') : t('Ghar ki choori gol nishan par rakhein. Gola choori ke andar poora fit karein.')}
      </p>
      <div className="-mx-4 my-4 grid min-h-[min(46dvh,372px)] place-items-center overflow-hidden bg-white">
        {step === 1 ? (
          <div className="flex h-[min(46dvh,372px)] items-end rounded-t-xl border-x-[3px] border-t-[3px] border-mor bg-mor-wash" style={{ width: CARD_MM * perMm }}>
            <p className="w-full pb-6 text-center font-bold text-mor-dark">{t('Card ki chaurai')}</p>
          </div>
        ) : (
          <div className="grid shrink-0 place-items-center rounded-full bg-mor-wash ring-[3px] ring-inset ring-mor" style={{ width: mm * perMm, height: mm * perMm }}>
            <p className="text-center"><strong className="block font-display text-4xl font-normal">{fits ? nearest : '?'}</strong>{fits && t(sizeInfo(nearest).hint)}</p>
          </div>
        )}
      </div>
      {step === 1
        ? <Slide key="card" label={t('Dabbe ki chaurai')} min={3.4} max={7.4} step={0.02} value={perMm} onChange={setPerMm} />
        : <Slide key="ring" label={t('Gole ki chaurai')} min={34} max={68} step={0.2} value={mm} onChange={setMm} />}
      {step === 2 && <button type="button" onClick={() => setStep(1)} className="mt-2 py-2 text-sm font-bold text-mor underline underline-offset-4">{t('Card dobara rakhein')}</button>}
    </Sheet>
  );
}

function Slide({ label, value, onChange, ...range }: { label: string; value: number; min: number; max: number; step: number; onChange: (value: number) => void }) {
  const t = useT();
  const nudge = (by: number) => onChange(Math.max(range.min, Math.min(range.max, value + by * range.step * 2)));
  return (
    <div className="flex items-center gap-2">
      <button type="button" aria-label={t('Chota karein')} onClick={() => nudge(-1)} className="grid size-11 shrink-0 place-items-center rounded-full border border-ink/25 bg-white"><Minus size={18} aria-hidden="true" /></button>
      <input type="range" aria-label={label} {...range} value={value} onChange={(event) => onChange(Number(event.target.value))} className="h-11 min-w-0 flex-1 accent-mor" />
      <button type="button" aria-label={t('Bara karein')} onClick={() => nudge(1)} className="grid size-11 shrink-0 place-items-center rounded-full border border-ink/25 bg-white"><Plus size={18} aria-hidden="true" /></button>
    </div>
  );
}

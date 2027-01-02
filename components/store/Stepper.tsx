'use client';

import { Minus, Plus } from 'lucide-react';
import { useT } from './Lang';

/** How many: minus, the number, plus. */
export default function Stepper({ qty, most, onChange }: { qty: number; most: number; onChange: (qty: number) => void }) {
  const t = useT();
  return (
    <div className="flex items-center gap-4">
      <span className="font-bold" id="qty">{t('Kitni?')}</span>
      <div role="group" aria-labelledby="qty" className="flex items-center rounded-full border border-ink/20 bg-white">
        <button type="button" aria-label={t('Kam karein')} disabled={qty <= 1} onClick={() => onChange(qty - 1)} className="grid size-11 place-items-center disabled:opacity-30"><Minus size={18} aria-hidden="true" /></button>
        <output className="w-8 text-center text-lg font-bold tabular-nums">{qty}</output>
        <button type="button" aria-label={t('Zyada karein')} disabled={qty >= most} onClick={() => onChange(qty + 1)} className="grid size-11 place-items-center disabled:opacity-30"><Plus size={18} aria-hidden="true" /></button>
      </div>
    </div>
  );
}

'use client';

import { Ruler } from 'lucide-react';
import { useState } from 'react';
import { useMine } from '@/lib/mine';
import { BAZAAR, INCHES, isBangleSize, KIDS_SIZES, LADIES_SIZES, sizeInfo, WIDTH_MM } from '@/lib/sizes';
import { useUi } from '@/lib/ui';
import { useT } from './Lang';
import Measure from './Measure';
import Sheet from './Sheet';

/** "Size details": opens the guide. Shows nothing on a design that has no bangle size. */
export function SizeLink({ sizes, className = '' }: { sizes: string[]; className?: string }) {
  const t = useT();
  if (!sizes.some(isBangleSize)) return null;
  return (
    <button type="button" onClick={() => useUi.setState({ guide: true })} className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-bold text-mor underline underline-offset-4 ${className}`}>
      <Ruler size={15} aria-hidden="true" />{t('Size details')}
    </button>
  );
}

/** The inner width of a bangle as it is read off a ruler. */
export function Width({ size }: { size: string }) {
  const t = useT();
  return INCHES[size] ? <span dir="ltr">{INCHES[size]} {t('inch')} ({Math.floor(WIDTH_MM[size])} mm)</span> : null;
}

/** What every size means, and how to find one's own. Mounted once; what was chosen stays chosen. */
export default function SizeGuide() {
  const open = useUi((state) => state.guide);
  return open ? <Guide /> : null;
}

function Guide() {
  const t = useT();
  const mine = useMine((state) => state.size);
  const [measuring, setMeasuring] = useState(false);
  const row = (size: string, words: string) => (
    <tr key={size} className={`border-t border-line align-top ${size === mine ? 'bg-mor-wash' : ''}`}>
      <th scope="row" className="py-2.5 pe-2 ps-2 text-start text-[1.1rem] font-extrabold tabular-nums">{size}</th>
      {INCHES[size] && <td className="whitespace-nowrap py-2.5 pe-3 font-semibold"><Width size={size} /></td>}
      <td colSpan={INCHES[size] ? 1 : 2} className="py-2.5 pe-2 text-ink/85">{words}{size === mine && <strong className="block text-mor">{t('Aap ka size')}</strong>}</td>
    </tr>
  );
  return (
    <Sheet title={t('Size details')} onClose={() => useUi.setState({ guide: false })}>
      <p className="text-[.95rem] leading-snug">{t('Size matlab choori ki andar ki chaurai, jahan se haath guzarta hai.')}</p>
      <h3 className="mt-4 font-display text-xl">{t('Ladies')}</h3>
      <table className="mt-1.5 w-full text-[.92rem] leading-snug"><tbody>
        {LADIES_SIZES.map((size) => row(size, [t(sizeInfo(size).hint), BAZAAR[size] && t('Bazaar mein isay {0} kehte hain', t(BAZAAR[size]))].filter(Boolean).join('. ')))}
      </tbody></table>
      <h3 className="mt-5 font-display text-xl">{t('Bachiyan')}</h3>
      <table className="mt-1.5 w-full text-[.92rem] leading-snug"><tbody>{KIDS_SIZES.map((size) => row(size, t(sizeInfo(size).hint)))}</tbody></table>
      <div className="mt-5 rounded-2xl bg-blush p-4">
        <h3 className="font-bold">{t('Apna size kaise maloom karein')}</h3>
        <ol className="mt-1.5 list-decimal space-y-1 ps-5 text-[.95rem] leading-snug">
          <li>{t('Apni koi theek aati choori lein.')}</li>
          <li>{t('Ruler se andar ka khula hissa seedha naapein.')}</li>
          <li>{t('Jo size mile wo chunein. Beech mein ho to bara size lein.')}</li>
        </ol>
        <button type="button" onClick={() => setMeasuring(true)} className="btn-line mt-3 w-full"><Ruler size={19} aria-hidden="true" /> {t('Phone par choori naapein')}</button>
      </div>
      {measuring && <Measure onClose={() => setMeasuring(false)} onSize={() => undefined} />}
    </Sheet>
  );
}

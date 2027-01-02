'use client';

import { countryOf, useCountry } from '@/lib/country';
import { useT } from './Lang';

/** "about $3.40" beside a rupee price, only for a customer who chose another country. */
export default function Abroad({ rupees, className = 'text-sm text-muted' }: { rupees: number; className?: string }) {
  const t = useT();
  const { code, rates } = useCountry();
  const { money } = countryOf(code);
  const rate = rates[money];
  if (code === 'PK' || !rate) return null;
  return <span className={`tabular-nums ${className}`}>{t('taqreeban')} {money} {(rupees * rate).toFixed(2)}</span>;
}

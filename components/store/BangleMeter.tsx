import { deliveryFor, type DeliveryRule } from '@/lib/delivery';
import { rupees } from '@/lib/text';

import { useT } from './Lang';

const GLASS = ['#CF3458', '#F2B14C', '#0B6B66', '#3B5BDB', '#B5179E'];

/** Five empty bangles that fill as the cart fills; the last one makes delivery free. */
export default function BangleMeter({ pieces, rule, compact = false }: { pieces: number; rule: DeliveryRule; compact?: boolean }) {
  const t = useT();
  if (rule.freeFrom < 1) return null;
  const { free, left } = deliveryFor(pieces, rule);
  const rings = Math.min(rule.freeFrom, 8);
  const words = free ? 'Delivery free ho gayi' : pieces ? t('{0} aur lein, delivery free', left) : t('{0} cheezein lein, delivery free', rule.freeFrom);
  return (
    <div className="flex items-center gap-3">
      <svg width={rings * 15 + 13} height="28" viewBox={`0 0 ${rings * 15 + 13} 28`} aria-hidden="true" className="shrink-0 rtl:-scale-x-100">
        {Array.from({ length: rings }, (_, i) => (
          <circle
            key={i}
            cx={14 + i * 15}
            cy="14"
            r="11"
            fill="none"
            strokeWidth={i < pieces ? 4 : 2}
            stroke={i < pieces ? GLASS[i % GLASS.length] : '#D8C3BC'}
            strokeDasharray={i < pieces ? undefined : '3 3'}
          />
        ))}
      </svg>
      <p className={`leading-tight ${compact ? 'text-sm' : 'text-[.95rem]'}`}>
        <strong className={free ? 'text-mor' : ''}>{words}</strong>
        {!free && !compact && <span className="block text-sm text-muted">{t('Warna poore Pakistan mein {0}', rupees(rule.charge))}</span>}
      </p>
    </div>
  );
}

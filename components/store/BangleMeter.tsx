import { deliveryFor, type DeliveryRule } from '@/lib/delivery';
import { rupees } from '@/lib/text';

const GLASS = ['#D3145A', '#E0AE4F', '#0B8A6A', '#3B5BDB', '#B5179E'];

/** Five empty bangles that fill as the cart fills; the last one makes delivery free. */
export default function BangleMeter({ pieces, rule, dark = false, compact = false }: { pieces: number; rule: DeliveryRule; dark?: boolean; compact?: boolean }) {
  if (rule.freeFrom < 1) return null;
  const { free, left } = deliveryFor(pieces, rule);
  const rings = Math.min(rule.freeFrom, 8);
  const words = free ? 'Delivery free ho gayi' : pieces ? `${left} aur lein, delivery free` : `${rule.freeFrom} cheezein lein, delivery free`;
  return (
    <div className={`flex items-center gap-3 ${dark ? 'text-white' : 'text-ink'}`}>
      <svg width={rings * 15 + 13} height="28" viewBox={`0 0 ${rings * 15 + 13} 28`} aria-hidden="true" className="shrink-0">
        {Array.from({ length: rings }, (_, i) => (
          <circle
            key={i}
            cx={14 + i * 15}
            cy="14"
            r="11"
            fill="none"
            strokeWidth={i < pieces ? 4 : 2}
            stroke={i < pieces ? GLASS[i % GLASS.length] : dark ? 'rgba(255,255,255,.35)' : '#CDBBC8'}
            strokeDasharray={i < pieces ? undefined : '3 3'}
          />
        ))}
      </svg>
      <p className={`leading-tight ${compact ? 'text-sm' : 'text-[.95rem]'}`}>
        <strong className={free ? (dark ? 'text-[#8FE3C8]' : 'text-leaf') : ''}>{words}</strong>
        {!free && !compact && <span className={`block text-sm ${dark ? 'text-white/70' : 'text-muted'}`}>Warna poore Pakistan mein {rupees(rule.charge)}</span>}
      </p>
    </div>
  );
}

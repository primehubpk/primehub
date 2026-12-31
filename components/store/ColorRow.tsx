import Link from 'next/link';
import { COLORS } from '@/lib/colors';
import { things } from '@/lib/text';

/** Colours shown as stacks of glass bangles; a tap opens everything in that colour. */
export default function ColorRow({ counts }: { counts: Record<string, number> }) {
  return (
    <ul className="mt-5 grid grid-cols-5 gap-x-1 gap-y-5 md:grid-cols-9">
      {COLORS.filter((color) => counts[color.key] > 0).map((color) => (
        <li key={color.key}>
          <Link href={`/shop?rang=${color.key}`} className="group block text-center" aria-label={`${color.label}, ${things(counts[color.key])}`}>
            <svg viewBox="0 0 64 64" className="mx-auto w-[82%] max-w-[92px] transition-transform duration-300 group-hover:rotate-12" fill="none" aria-hidden="true">
              {[0, 1, 2].map((i) => {
                const paint = color.paint === 'conic' ? ['#D3145A', '#E0AE4F', '#0B8A6A'][i] : color.paint;
                return (
                  <g key={i} transform={`translate(${26 + i * 6} ${36 - i * 4})`}>
                    <circle r="21" stroke={paint} strokeWidth="5" />
                    <circle r="21" stroke="#000" strokeOpacity=".16" strokeWidth="5" strokeDasharray="34 98" strokeDashoffset="-8" />
                    <circle r="21.8" stroke="#fff" strokeOpacity=".75" strokeWidth="1.3" strokeLinecap="round" strokeDasharray="22 115" strokeDashoffset="-72" />
                  </g>
                );
              })}
            </svg>
            <span className="mt-1 block text-[.8rem] font-semibold md:text-base">{color.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

import { rupees } from '@/lib/text';

export default function Price({ price, was, size = 'md', dark = false }: { price: number; was?: number; size?: 'md' | 'lg'; dark?: boolean }) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-extrabold tabular-nums ${size === 'lg' ? 'text-[1.6rem] leading-none' : 'text-[1.1rem] leading-tight'}`}>{rupees(price)}</span>
      {was ? (
        <s className={`tabular-nums ${size === 'lg' ? 'text-base' : 'text-sm'} ${dark ? 'text-white/60' : 'text-muted'}`}>
          <span className="sr-only">pehle </span>{rupees(was)}
        </s>
      ) : null}
    </p>
  );
}

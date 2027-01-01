import Mark from './Mark';

/** The dark tile, and beside it the shop's name in three short lines. */
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <Mark className="size-10 rounded-[12px] text-[1.3rem] ring-1 ring-white/20 md:size-11" />
      <span className="text-[.78rem] font-extrabold leading-[1.06] tracking-[-.01em] md:text-[.86rem]"><span className="block">Prime</span><span className="block">Hub</span><span className="block">Mall</span></span>
    </span>
  );
}

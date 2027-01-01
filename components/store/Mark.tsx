/** The short mark of the shop: PH in gold on a dark green tile. */
export default function Mark({ className = 'size-10 rounded-[13px] text-[1.2rem]' }: { className?: string }) {
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center bg-[radial-gradient(120%_120%_at_30%_10%,#1F4F4B,#0B201F)] font-display leading-none tracking-[-.02em] text-genda ${className}`}>PH</span>;
}

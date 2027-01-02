/** The short mark of the shop: PH in gold on a dark tile. */
export default function Mark({ className = 'size-10 rounded-[12px] text-[1.25rem]', tile = 'bg-ink' }: { className?: string; tile?: string }) {
  return <span aria-hidden="true" className={`grid shrink-0 place-items-center mark font-display leading-none tracking-[-.02em] text-genda ${tile} ${className}`}>PH</span>;
}

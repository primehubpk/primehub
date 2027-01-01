/** The shop's name inside a thin bangle. */
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`relative inline-grid h-11 place-items-center px-5 ${className}`}>
      <svg viewBox="0 0 160 44" preserveAspectRatio="none" fill="none" aria-hidden="true" className="absolute inset-0 h-full w-full">
        <ellipse cx="80" cy="22" rx="79" ry="21" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
        <ellipse cx="80" cy="22" rx="75.5" ry="18" stroke="#CF3458" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="font-display text-[1.32rem] leading-none tracking-[-.01em]">PrimeHubMall</span>
    </span>
  );
}

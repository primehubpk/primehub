/** Three linked bangles and the shop's name. */
export default function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="34" height="26" viewBox="0 0 34 26" fill="none" aria-hidden="true">
        <circle cx="11" cy="13" r="9.5" stroke="#E0AE4F" strokeWidth="2.4" />
        <circle cx="17" cy="13" r="9.5" stroke="#F2447F" strokeWidth="2.4" />
        <circle cx="23" cy="13" r="9.5" stroke="#3FC79F" strokeWidth="2.4" />
      </svg>
      <span className="font-display text-[1.35rem] leading-none tracking-[-.01em]">PrimeHubMall</span>
    </span>
  );
}

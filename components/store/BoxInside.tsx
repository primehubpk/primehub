/** What a deal box holds, in lines short enough to read at a glance. */
export default function BoxInside({ lines, dark = false, className = '' }: { lines: string[]; dark?: boolean; className?: string }) {
  const [first, ...rest] = lines;
  return (
    <div className={`rounded-xl px-3.5 py-2.5 ${dark ? 'bg-white/10' : 'bg-blush'} ${className}`}>
      <h3 className={`text-[.8rem] font-bold ${dark ? 'text-genda' : 'text-mor-dark'}`}>Box mein kya hai</h3>
      {first && <p className="mt-0.5 text-[1.05rem] font-bold leading-snug">{first}</p>}
      {rest.map((line) => <p key={line} className="mt-0.5 text-[.92rem] leading-snug">{line}</p>)}
      <p className={`mt-1 text-[.84rem] ${dark ? 'text-white/75' : 'text-muted'}`}>Jaisa photo mein hai, waisa hi milega</p>
    </div>
  );
}

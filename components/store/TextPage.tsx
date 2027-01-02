/** Plain reading page for the shop's rules. */
export default function TextPage({ title, intro, lines, children }: { title: string; intro?: string; lines?: Array<{ head: string; text: string }>; children?: React.ReactNode }) {
  return (
    <article className="wrap max-w-2xl pt-6 md:pt-12">
      <h1 className="heading">{title}</h1>
      {intro && <p className="mt-3 text-lg">{intro}</p>}
      {children}
      {lines && lines.length > 0 && (
        <div className="mt-6 space-y-4 leading-relaxed">
          {lines.map((line) => (line.head
            ? <section key={line.text}><h2 className="font-bold">{line.head}</h2><p className="text-ink/85">{line.text}</p></section>
            : <p key={line.text} className="text-ink/85">{line.text}</p>))}
        </div>
      )}
    </article>
  );
}

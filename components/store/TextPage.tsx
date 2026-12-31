/** Plain reading page for policies. "Heading: text" lines from the saved policy become headed paragraphs. */
export default function TextPage({ title, intro, text, children }: { title: string; intro?: string; text?: string; children?: React.ReactNode }) {
  return (
    <article className="wrap max-w-2xl pt-6 md:pt-12">
      <h1 className="heading">{title}</h1>
      {intro && <p className="mt-3 text-lg">{intro}</p>}
      {children}
      {text && (
        <div className="mt-6 space-y-4 leading-relaxed">
          {text.split('\n').map((line) => {
            const parts = /^([A-Z][\w ()-]{2,40}):\s+(.+)$/.exec(line);
            return parts
              ? <section key={line}><h2 className="font-bold">{parts[1]}</h2><p className="text-ink/85">{parts[2]}</p></section>
              : <p key={line} className="text-ink/85">{line}</p>;
          })}
        </div>
      )}
    </article>
  );
}

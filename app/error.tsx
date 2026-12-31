'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap grid min-h-[70vh] place-items-center text-center">
      <div>
        <h1 className="heading">Safha nahi khula</h1>
        <p className="mt-2 text-muted">Internet ya hamari taraf se masla hai. Aap ka cart mehfooz hai.</p>
        <button type="button" onClick={reset} className="btn-rani mt-6">Dobara kholein</button>
      </div>
    </main>
  );
}

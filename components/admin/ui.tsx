'use client';

import Sheet from '@/components/store/Sheet';

export function Notice({ text, bad = false }: { text: string; bad?: boolean }) {
  return text ? <p role={bad ? 'alert' : 'status'} className={`rounded-xl p-3 font-semibold ${bad ? 'bg-rani-wash text-rani-dark' : 'bg-leaf-wash text-leaf'}`}>{text}</p> : null;
}

export function Label({ text, hint, children }: { text: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-bold">{text}{hint && <span className="ml-2 text-sm font-normal text-muted">{hint}</span>}</span>
      {children}
    </label>
  );
}

/** Asks once before something that cannot be brought back, saying exactly what will happen. */
export function Confirm({ title, text, action, busy, onYes, onClose }: { title: string; text: string; action: string; busy: boolean; onYes: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose} footer={<div className="grid grid-cols-2 gap-3"><button type="button" className="btn-line" onClick={onClose} disabled={busy}>Rehne dein</button><button type="button" className="btn-rani" onClick={onYes} disabled={busy}>{busy ? 'Ho raha hai...' : action}</button></div>}>
      <p className="whitespace-pre-line text-lg leading-relaxed">{text}</p>
    </Sheet>
  );
}

'use client';

import Sheet from '@/components/store/Sheet';

export function Notice({ text, bad = false }: { text: string; bad?: boolean }) {
  return text ? <p role={bad ? 'alert' : 'status'} className={`rounded-xl p-3 font-semibold ${bad ? 'bg-mor-wash text-mor-dark' : 'bg-mor-wash text-mor'}`}>{text}</p> : null;
}

/** What just happened, always in sight however far down the list he is. `undo` takes the last step back. */
export function Said({ text, error = '', undo, busy = false }: { text: string; error?: string; undo?: () => void; busy?: boolean }) {
  return (
    <div className="sticky top-2 z-20 space-y-2 empty:hidden md:top-16">
      {text && <div role="status" className="flex items-center justify-between gap-3 rounded-xl bg-night p-3 font-semibold text-white shadow-lg"><span>{text}</span>{undo && <button type="button" disabled={busy} onClick={undo} className="min-h-[40px] shrink-0 rounded-lg bg-white/15 px-3 font-bold">Wapas lein</button>}</div>}
      {error && <p role="alert" className="rounded-xl bg-mor-wash p-3 font-semibold text-mor-dark shadow-lg ring-1 ring-mor/30">{error}</p>}
    </div>
  );
}

/** "3 products", "1 product". */
export const counted = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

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
    <Sheet title={title} onClose={onClose} footer={<div className="grid grid-cols-2 gap-3"><button type="button" className="btn-line" onClick={onClose} disabled={busy}>Rehne dein</button><button type="button" className="btn-main" onClick={onYes} disabled={busy}>{busy ? 'Ho raha hai...' : action}</button></div>}>
      <p className="whitespace-pre-line text-lg leading-relaxed">{text}</p>
    </Sheet>
  );
}

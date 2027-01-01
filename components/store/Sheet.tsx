'use client';

import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** Bottom sheet on phones, centred window on bigger screens. Always above the bottom bar and never wider than the screen. */
export default function Sheet({ title, onClose, children, footer, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; dialog?.close(); };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => { event.preventDefault(); close.current(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close.current(); }}
      className="shade fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-night-deep/60 p-0 text-ink backdrop:bg-transparent"
    >
      <div className="pointer-events-none flex h-full w-full items-end justify-center sm:items-center sm:p-6">
        <div className={`sheet pointer-events-auto flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-page sm:rounded-2xl ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}>
          <header className="flex items-center justify-between gap-3 border-b border-line py-2 pl-4 pr-2">
            <h2 className="min-w-0 truncate font-display text-lg">{title}</h2>
            <button type="button" onClick={() => close.current()} aria-label="Band karein" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-line/60"><X size={22} aria-hidden="true" /></button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
          {footer && <footer className="border-t border-line bg-white p-4 pb-[calc(1rem+var(--safe-b))]">{footer}</footer>}
        </div>
      </div>
    </dialog>
  );
}

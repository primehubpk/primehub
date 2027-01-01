'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useBackCloses } from '@/lib/back';

/** Bottom sheet on phones, centred window on bigger screens. Always above the bottom bar and never wider than the screen. */
export default function Sheet({ title, onClose, children, footer, wide = false, bare = false, onLink }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean; /** Without the title line and the padding; almost the whole screen. */ bare?: boolean; /** Answers a tap on a link in here itself when it returns true. */ onLink?: (href: string) => boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  const router = useRouter();
  const leave = useBackCloses(() => close.current());
  // A link in here takes the place of this card in the history, so back leads to the page under it.
  const follow = (event: React.MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="/"]');
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    const href = link.getAttribute('href')!;
    if (onLink?.(href)) return;
    leave();
    router.replace(href);
  };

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
      onClickCapture={follow}
      onCancel={(event) => { event.preventDefault(); close.current(); }}
      onClick={(event) => { if (event.target === event.currentTarget) close.current(); }}
      className="shade fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-night-deep/60 p-0 text-ink backdrop:bg-transparent"
    >
      <div className="pointer-events-none flex h-full w-full items-end justify-center sm:items-center sm:p-6">
        <div className={`sheet pointer-events-auto flex ${bare ? 'h-[97dvh] rounded-t-[30px] sm:h-[min(94dvh,880px)] sm:rounded-[30px]' : 'max-h-[92dvh] rounded-t-2xl sm:rounded-2xl'} w-full flex-col overflow-hidden bg-page ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'}`}>
          {!bare && <header className="flex items-center justify-between gap-3 border-b border-line py-2 pl-4 pr-2">
            <h2 className="min-w-0 truncate font-display text-lg">{title}</h2>
            <button type="button" onClick={() => close.current()} aria-label="Band karein" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-line/60"><X size={22} aria-hidden="true" /></button>
          </header>}
          <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${bare ? 'no-bar' : 'p-4'}`}>{children}</div>
          {footer && <footer className={`border-t border-line bg-white ${bare ? 'px-4 pb-[calc(.75rem+var(--safe-b))] pt-3' : 'p-4 pb-[calc(1rem+var(--safe-b))]'}`}>{footer}</footer>}
        </div>
      </div>
    </dialog>
  );
}

'use client';

import { useEffect, useRef } from 'react';
import type { Card } from '@/lib/types';
import { useUi } from '@/lib/ui';
import { Large } from './DetailTag';
import { useT } from './Lang';

const close = () => useUi.setState({ details: null });

/** The black details card of any design in a list, over the page. Mounted once. */
export default function DetailCard() {
  const card = useUi((state) => state.details);
  return card ? <Over key={card.id} card={card} /> : null;
}

function Over({ card }: { card: Card }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={t.title(card.title)} onCancel={(event) => { event.preventDefault(); close(); }} onClick={(event) => { if (event.target === event.currentTarget) close(); }} className="shade fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-night-deep/60 p-0 backdrop:bg-transparent">
      <div className="pointer-events-none mx-auto flex h-full max-w-[424px] items-center">
        <div className="pointer-events-auto relative max-h-[86dvh] w-full"><Large card={card} onClose={close} inline /></div>
      </div>
    </dialog>
  );
}

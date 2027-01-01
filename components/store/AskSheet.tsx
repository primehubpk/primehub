'use client';

import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { isBangles } from '@/lib/details';
import { SITE_URL } from '@/lib/site';
import { rupees, whatsappLink } from '@/lib/text';
import type { Card } from '@/lib/types';
import { useUi } from '@/lib/ui';
import Photo from './Photo';
import { productPath } from './ProductCard';
import Sheet from './Sheet';
import { useStoreInfo } from './StoreContext';

/** A question about one design. It opens WhatsApp with the design already written in it. */
export default function AskSheet() {
  const card = useUi((state) => state.asking);
  return card ? <Ask key={card.id} card={card} /> : null;
}

function Ask({ card }: { card: Card }) {
  const { whatsapp } = useStoreInfo();
  const [words, setWords] = useState('');
  const ready = [
    card.facts.pack || !isBangles(card.category) ? 'Is mein kaun kaun se rang hain?' : 'Is mein kitni choorian hain?',
    ...(card.sizes.length ? ['Mera size kaunsa hoga?'] : []),
    'Doosre rang mil jayenge?',
    'Delivery kitne din mein hogi?',
  ];
  const message = ['Assalam o Alaikum!', words.trim() || 'Mujhe is design ke baare mein poochna hai.', '', card.title, rupees(card.price), SITE_URL + productPath(card.id)].join('\n');
  const close = () => useUi.setState({ asking: null });
  return (
    <Sheet
      title="Sawal poochein"
      onClose={close}
      footer={<a href={whatsappLink(whatsapp, message)} onClick={close} target="_blank" rel="noopener noreferrer" className="btn-main w-full"><MessageCircle size={20} aria-hidden="true" /> WhatsApp par poochein</a>}
    >
      <div className="flex items-center gap-3">
        <Photo src={card.photo} alt="" ratio={1} eager className="!w-16 shrink-0 rounded-xl" />
        <p className="line-clamp-2 font-semibold leading-snug">{card.title}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {ready.map((text) => <button key={text} type="button" aria-pressed={words === text} onClick={() => setWords(text)} className={`chip !whitespace-normal py-2 text-left ${words === text ? 'border-mor bg-mor text-white' : 'border-ink/20 bg-white'}`}>{text}</button>)}
      </div>
      <textarea rows={3} value={words} onChange={(event) => setWords(event.target.value)} aria-label="Aap ka sawal" placeholder="Ya apna sawal yahan likhein" className="field mt-3 py-3" />
    </Sheet>
  );
}

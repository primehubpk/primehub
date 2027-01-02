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
import { useT } from './Lang';

/** What buyers ask most about a design, the likeliest first. */
export const readyQuestions = (card: Card) => [
  card.facts.pack || card.box || !isBangles(card.category) ? 'Is mein kaun kaun se rang hain?' : 'Is mein kitni choorian hain?',
  ...(card.sizes.length ? ['Mera size kaunsa hoga?'] : []),
  'Delivery kitne din mein hogi?',
  'Doosre rang mil jayenge?',
];

/** A question about one design. It opens WhatsApp with the design already written in it. */
export default function AskSheet() {
  const card = useUi((state) => state.asking);
  return card ? <Ask key={card.id} card={card} /> : null;
}

function Ask({ card }: { card: Card }) {
  const t = useT();
  const { whatsapp } = useStoreInfo();
  const [words, setWords] = useState(() => useUi.getState().askWords);
  // The shop finds the design by its own name, so that stays as it is in every language.
  const message = [t('Assalam o Alaikum!'), words.trim() || t('Mujhe is design ke baare mein poochna hai.'), '', card.title, rupees(card.price), SITE_URL + productPath(card.id)].join('\n');
  const close = () => useUi.setState({ asking: null, askWords: '' });
  return (
    <Sheet
      title={t('Sawal poochein')}
      onClose={close}
      footer={<a href={whatsappLink(whatsapp, message)} onClick={close} target="_blank" rel="noopener noreferrer" className="btn-main w-full"><MessageCircle size={20} aria-hidden="true" /> {t('WhatsApp par poochein')}</a>}
    >
      <div className="flex items-center gap-3">
        <Photo src={card.photo} alt="" ratio={1} eager className="!w-16 shrink-0 rounded-xl" />
        <p className="line-clamp-2 font-semibold leading-snug">{t.title(card.title)}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {readyQuestions(card).map((text) => t(text)).map((text) => <button key={text} type="button" aria-pressed={words === text} onClick={() => setWords(text)} className={`chip !whitespace-normal py-2 text-start ${words === text ? 'border-mor bg-mor text-white' : 'border-ink/20 bg-white'}`}>{text}</button>)}
      </div>
      <textarea rows={3} value={words} onChange={(event) => setWords(event.target.value)} aria-label={t('Aap ka sawal')} placeholder={t('Ya apna sawal yahan likhein')} className="field mt-3 py-3" />
    </Sheet>
  );
}

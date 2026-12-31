'use client';

import Link from 'next/link';
import { Heart, MessageCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { loadCards } from '@/lib/catalogClient';
import { useMine } from '@/lib/mine';
import { SITE_URL } from '@/lib/site';
import { rupees } from '@/lib/text';
import type { Card } from '@/lib/types';
import { productPath, Wall } from './ProductCard';

/** Everything she marked with a heart, ready to buy or to show someone at home. */
export default function Liked() {
  const liked = useMine((state) => state.liked);
  const [all, setAll] = useState<Card[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { loadCards().then(setAll).catch(() => setFailed(true)); }, []);

  const cards = liked.map((id) => all?.find((card) => card.id === id)).filter((card): card is Card => Boolean(card));
  const message = ['Meri pasand PrimeHubMall se:', ...cards.slice(0, 15).map((card) => `${card.title}, ${rupees(card.price)}\n${SITE_URL}${productPath(card.id)}`)].join('\n\n');

  return (
    <div className="wrap min-h-[60vh] pt-6 md:pt-10">
      <h1 className="heading">Pasand</h1>
      {failed && <p role="alert" className="mt-4 rounded-xl bg-rani-wash p-4">Internet ruk gaya. Safha dobara kholein.</p>}
      {!failed && !all && <p className="mt-4 text-muted">Dekh rahe hain...</p>}
      {all && cards.length === 0 && (
        <div className="mx-auto max-w-sm py-16 text-center">
          <Heart size={44} strokeWidth={1.3} aria-hidden="true" className="mx-auto text-rani" />
          <p className="mt-4 text-lg">Jo cheez achi lage us par dil dabayein. Wo yahan jama hoti jayegi.</p>
          <Link href="/shop" className="btn-rani mt-6">Choorian dekhein</Link>
        </div>
      )}
      {cards.length > 0 && (
        <>
          <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn-line mt-4"><MessageCircle size={20} aria-hidden="true" /> Ghar walon ko WhatsApp karein</a>
          <div className="mt-6"><Wall cards={cards} /></div>
        </>
      )}
    </div>
  );
}

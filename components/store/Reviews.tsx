'use client';

import { Star } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PublicReview } from '@/app/api/reviews/route';
import Photo from './Photo';
import { useT } from './Lang';

/** Real reviews from delivered orders only. With none yet, nothing is shown. */
export default function Reviews({ productId }: { productId: string }) {
  const t = useT();
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const place = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = place.current;
    if (!node) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      fetch(`/api/reviews?productId=${encodeURIComponent(productId)}`)
        .then((response) => (response.ok ? response.json() : { reviews: [] }))
        .then((data: { reviews: PublicReview[] }) => setReviews(data.reviews))
        .catch(() => undefined);
    }, { rootMargin: '600px' });
    watch.observe(node);
    return () => watch.disconnect();
  }, [productId]);

  return (
    <div ref={place}>
      {reviews.length > 0 && (
        <section aria-labelledby="reviews" className="wrap mt-14">
          <h2 id="reviews" className="heading">{t('Khareedne walon ki raaye')}</h2>
          <ul className="mt-5 grid gap-6 md:grid-cols-2">
            {reviews.map((review) => (
              <li key={review.id} className="border-t border-line pt-4">
                <Stars rating={review.rating} />
                <p className="mt-2 whitespace-pre-line">{review.comment}</p>
                {review.photo && <Photo src={review.photo} alt={t('{0} ki photo', review.name)} className="mt-3 !w-40 rounded-lg" />}
                <p className="mt-2 text-sm text-muted">{review.name}, {t('order milne ke baad')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function Stars({ rating }: { rating: number }) {
  const t = useT();
  return (
    <span role="img" aria-label={t('5 mein se {0}', rating)} className="flex gap-0.5 text-genda">
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={18} fill={n <= rating ? 'currentColor' : 'none'} aria-hidden="true" />)}
    </span>
  );
}

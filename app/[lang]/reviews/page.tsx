import type { Metadata } from 'next';
import Link from 'next/link';
import Photo from '@/components/store/Photo';
import { productPath } from '@/components/store/ProductCard';
import { Stars } from '@/components/store/Reviews';
import { getReviews, getStore, ratingOf } from '@/lib/store';
import { type LangParams, pageT } from '@/lib/lang/server';

export const revalidate = 600;
export const metadata: Metadata = { title: 'Rating aur reviews', alternates: { canonical: '/reviews' } };

export default async function ReviewsPage(props: LangParams) {
  const t = await pageT(props);
  const [reviews, { cards }] = await Promise.all([getReviews(), getStore()]);
  const { average, count } = ratingOf(reviews);
  const byId = new Map(cards.map((card) => [card.id, card]));
  return (
    <div className="wrap min-h-[60vh] max-w-3xl pt-6 md:pt-12">
      <h1 className="heading">{t('Rating aur reviews')}</h1>
      {count > 0 ? (
        <>
          <p className="mt-3 flex items-center gap-3 text-lg"><strong className="font-display text-4xl font-normal tabular-nums">{average.toFixed(1)}</strong> <Stars rating={Math.round(average)} /> <span className="text-muted">{t('{0} reviews', count)}</span></p>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {reviews.map((review) => {
              const card = byId.get(review.productId);
              return (
                <li key={review.id} className="flex gap-4 py-5">
                  {card && <Link href={productPath(card.id)} prefetch={false} className="w-20 shrink-0 self-start"><Photo src={card.photo} alt={t.title(card.title)} ratio={card.ratio} className="rounded-lg" /></Link>}
                  <div className="min-w-0">
                    <Stars rating={review.rating} />
                    <p className="mt-1.5 whitespace-pre-line">{review.comment}</p>
                    {review.photo && <Photo src={review.photo} alt={t('{0} ki photo', review.name)} className="mt-3 !w-40 rounded-lg" />}
                    <p className="mt-1.5 text-sm text-muted">{review.name}, {t('order milne ke baad')}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="mt-6 rounded-2xl bg-blush p-6">
          <p className="text-lg">{t('Abhi koi review nahi aaya. Yahan sirf asli reviews lagte hain.')}</p>
          <p className="mt-2 text-muted">{t('Order mil jaye to Order track wale safhe se apni raaye likh dein, wo yahan nazar aayegi.')}</p>
          <Link href="/track" className="btn-main mt-5">{t('Order track karein')}</Link>
        </div>
      )}
    </div>
  );
}

import { admin } from '@/lib/adminRoute';
import { findGaps, saveBoxPrices, saveCount, savePrice } from '@/lib/gaps';
import { FormError } from '@/lib/products';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Products that still need a word from the owner: a count, or which of two prices is right. */
export const GET = admin(async () => findGaps());

/** One field of one product at a time. */
export const PATCH = admin(async (request) => {
  const body = await request.json();
  if ('count' in body) await saveCount(body.id, body.count, body.unit);
  else if ('price' in body) await savePrice(body.id, body.price);
  else throw new FormError('Kya likhna hai, samajh nahi aaya.');
});

export const POST = admin(async () => ({ ok: true, saved: await saveBoxPrices() }));

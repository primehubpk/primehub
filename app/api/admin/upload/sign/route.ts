import { admin } from '@/lib/adminRoute';
import { FormError } from '@/lib/products';
import { photoTickets } from '@/lib/r2';

export const runtime = 'nodejs';

/** The photos themselves never pass through here: the browser sends them straight to the photo store. */
export const POST = admin(async (request) => {
  const { photos } = await request.json();
  if (!Array.isArray(photos) || !photos.length || photos.length > 60) throw new FormError('Ek dafa mein 1 se 60 tak photos.');
  return { tickets: await photoTickets(photos.map((photo) => ({ name: String(photo?.name ?? ''), type: String(photo?.type ?? '') }))) };
});

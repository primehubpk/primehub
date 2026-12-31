import { admin } from '@/lib/adminRoute';
import { FormError } from '@/lib/products';
import { shrinkPhoto, store } from '@/lib/r2';

export const runtime = 'nodejs';
export const maxDuration = 60;

const SONGS: Record<string, string> = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', ogg: 'audio/ogg', wav: 'audio/wav' };
// Vercel takes at most 4.5 MB in one request. The admin page makes photos smaller before sending.
const MAX = 4.4 * 1024 * 1024;

export const POST = admin(async (request) => {
  const file = (await request.formData()).get('file');
  if (!(file instanceof File)) throw new FormError('File nahi mili.');
  if (file.size > MAX) throw new FormError('File 4 MB se badi hai. Choti file dein.');
  const body = Buffer.from(await file.arrayBuffer());
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (SONGS[ext]) return store('player-music', file.name, ext, body, SONGS[ext]);
  const photo = await shrinkPhoto(body).catch(() => { throw new FormError('Ye photo nahi khuli. Doosri photo dein.'); });
  const saved = await store('products', file.name, 'webp', photo.data, 'image/webp');
  return { ...saved, width: photo.width, height: photo.height };
});

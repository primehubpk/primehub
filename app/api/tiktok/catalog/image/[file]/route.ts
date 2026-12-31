import sharp from 'sharp';
import { getProduct } from '@/lib/store';

export const runtime = 'nodejs';

/** Meta and TikTok want JPEG; the shop keeps WebP. The whole photo is kept, on white. */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const token = /^p_([A-Za-z0-9_-]+)\.jpg$/.exec((await params).file)?.[1];
  if (!token) return new Response('Not found', { status: 404 });
  try {
    const product = await getProduct(Buffer.from(token, 'base64url').toString());
    if (!product?.photo.startsWith('https://')) return new Response('Not found', { status: 404 });
    const source = await fetch(product.photo, { signal: AbortSignal.timeout(10_000) });
    if (!source.ok) return new Response('Photo not available', { status: 502 });
    const jpeg = await sharp(Buffer.from(await source.arrayBuffer()))
      .resize({ width: 1024, height: 1024, fit: 'contain', background: '#ffffff' })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 88 })
      .toBuffer();
    return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000' } });
  } catch (error) {
    console.error('[feed image]', error instanceof Error ? error.message : 'unknown');
    return new Response('Photo not available', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { insert, read } from '@/lib/db';

export const runtime = 'nodejs';

export type PublicReview = { id: string; name: string; rating: number; comment: string; photo: string; date: string };

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
type Row = { id: string; name: string | null; rating: number | null; comment: string | null; image_url: string | null; created_at: string };

export async function GET(request: Request) {
  const productId = text(new URL(request.url).searchParams.get('productId'), 160);
  if (!productId) return NextResponse.json({ reviews: [] });
  try {
    const rows = await read<Row>('reviews', {
      select: 'id,name,rating,comment,image_url,created_at', product_id: `eq.${productId}`, verified: 'eq.true', order: 'created_at.desc', limit: '30',
    }, { service: true });
    const reviews = rows.map((row): PublicReview => ({
      id: row.id, name: text(row.name, 80) || 'Customer', rating: Math.min(5, Math.max(1, Number(row.rating) || 5)), comment: text(row.comment, 1200), photo: text(row.image_url, 1200), date: row.created_at,
    }));
    return NextResponse.json({ reviews }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400' } });
  } catch {
    return NextResponse.json({ reviews: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

/** Only an order that was delivered can be reviewed, once per product. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const productId = text(body.productId, 160);
    const orderId = text(body.orderId, 160);
    const rating = Math.floor(Number(body.rating));
    const comment = text(body.comment, 1200);
    if (!productId || !orderId || !(rating >= 1 && rating <= 5) || comment.length < 3) return NextResponse.json({ error: 'Sitare chunein aur do lafz likhein.' }, { status: 400 });

    const [order] = await read<{ status: string; items: Array<{ productId?: string }>; customer: { name?: string } }>('orders', { select: 'status,items,customer', id: `eq.${orderId}`, limit: '1' }, { service: true });
    if (!order || order.status !== 'delivered' || !order.items?.some((item) => item.productId === productId)) {
      return NextResponse.json({ error: 'Raaye order milne ke baad likhi ja sakti hai.' }, { status: 403 });
    }
    const id = createHash('sha256').update(`${orderId}:${productId}`).digest('hex');
    const [already] = await read('reviews', { select: 'id', id: `eq.${id}`, limit: '1' }, { service: true });
    if (already) return NextResponse.json({ error: 'Is cheez par aap ki raaye pehle se mojood hai.' }, { status: 409 });
    const name = text(order.customer?.name, 80).split(' ')[0] || 'Customer';
    const review = { productId, orderId, name, rating, comment, verified: true, source: 'verified_order', createdAt: new Date().toISOString() };
    await insert('reviews', { id, product_id: productId, order_id: orderId, name, rating, comment, verified: true, source: 'verified_order', payload: review, authoritative_source: 'supabase', mirror_status: 'synced' });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[reviews]', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Raaye abhi nahi gayi. Dobara koshish karein.' }, { status: 503 });
  }
}

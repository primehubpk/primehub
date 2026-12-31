import { NextResponse } from 'next/server';
import { read } from '@/lib/db';
import { pakMobile } from '@/lib/text';

export const runtime = 'nodejs';

type Row = {
  id: string;
  items: Array<{ productId?: string; title?: string; quantity?: number; image?: string; variant?: { size?: string; color?: string } | null }> | null;
  total: number;
  status: string;
  created_at: string;
};

export type TrackedOrder = { id: string; status: string; total: number; date: string; items: Array<{ id: string; title: string; qty: number; photo: string; size: string }> };

/** Tells how far an order is. Name and address are never sent: anyone can type a phone number. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const phone = pakMobile(body.phone);
  if (!phone) return NextResponse.json({ error: 'Mobile number poora likhein, jaise 0300 1234567.' }, { status: 400 });
  try {
    // Older orders kept the number the way it was typed.
    const forms = [phone, `92${phone.slice(1)}`, `+92${phone.slice(1)}`, `${phone.slice(0, 4)}-${phone.slice(4)}`, `${phone.slice(0, 4)} ${phone.slice(4)}`];
    const rows = await read<Row>('orders', {
      select: 'id,items,total,status,created_at',
      'customer->>phone': `in.(${forms.map((form) => `"${form}"`).join(',')})`,
      order: 'created_at.desc',
      limit: '20',
    }, { service: true });
    const orders = rows.map((row): TrackedOrder => ({
      id: row.id,
      status: row.status,
      total: Number(row.total),
      date: row.created_at,
      items: (row.items ?? []).map((item) => ({ id: item.productId ?? '', title: item.title ?? '', qty: item.quantity ?? 1, photo: item.image ?? '', size: item.variant?.size ?? '' })),
    }));
    return NextResponse.json({ orders }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[track]', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Abhi order nahi khul raha. Thori der mein dobara dekhein.' }, { status: 503 });
  }
}

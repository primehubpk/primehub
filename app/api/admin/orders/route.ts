import { admin } from '@/lib/adminRoute';
import { patch, read } from '@/lib/db';
import { FormError, type Payload } from '@/lib/products';

export const runtime = 'nodejs';

const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAGE = 30;

export type AdminOrder = {
  id: string;
  status: string;
  total: number;
  deliveryCharge: number;
  createdAt: string;
  source: string;
  pickup: boolean;
  customer: { name?: string; phone?: string; city?: string; address?: string; notes?: string };
  items: Array<{ productId?: string; title?: string; price?: number; quantity?: number; image?: string; variant?: { color?: string; size?: string } | null }>;
};

type Row = { id: string; status: string; total: number; delivery_charge: number; created_at: string; source: string | null; fulfillment: string | null; customer: AdminOrder['customer'] | null; items: AdminOrder['items'] | null };

export const GET = admin(async (request) => {
  const params = new URL(request.url).searchParams;
  const status = params.get('status') ?? '';
  const page = Math.max(0, Number(params.get('page')) || 0);
  const rows = await read<Row>('orders', {
    select: 'id,status,total,delivery_charge,created_at,source,fulfillment,customer,items',
    ...(STATUSES.includes(status) ? { status: `eq.${status}` } : {}),
    order: 'created_at.desc',
    limit: String(PAGE + 1),
    offset: String(page * PAGE),
  }, { service: true });
  const orders = rows.slice(0, PAGE).map((row): AdminOrder => ({
    id: row.id, status: row.status, total: Number(row.total), deliveryCharge: Number(row.delivery_charge), createdAt: row.created_at,
    source: row.source ?? '', pickup: row.fulfillment === 'self_collect', customer: row.customer ?? {}, items: row.items ?? [],
  }));
  return { orders, more: rows.length > PAGE };
});

export const PATCH = admin(async (request) => {
  const { id, status } = await request.json();
  if (!STATUSES.includes(status)) throw new FormError('Ye haalat theek nahi.');
  const [order] = await read<{ payload: Payload }>('orders', { select: 'payload', id: `eq.${id}`, limit: '1' }, { service: true });
  if (!order) throw new FormError('Order nahi mila.');
  const now = new Date().toISOString();
  await patch('orders', { id: `eq.${id}` }, { status, payload: { ...order.payload, status, updatedAt: now }, updated_at: now });
});

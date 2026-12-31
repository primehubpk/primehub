import { NextResponse } from 'next/server';
import { DatabaseError, insert, read } from '@/lib/db';
import { OrderError, priceOrder, readLines } from '@/lib/orders';
import { pakMobile } from '@/lib/text';

export const runtime = 'nodejs';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const text = (value: unknown, max: number) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

function readCustomer(input: Record<string, unknown> | undefined, pickup: boolean) {
  const customer = {
    name: text(input?.name, 120),
    phone: pakMobile(input?.phone),
    city: pickup ? 'Lahore' : text(input?.city, 80),
    address: pickup ? 'PrimeHub Shop Pickup' : text(input?.address, 500),
    notes: text(input?.notes, 500),
    email: '',
  };
  if (customer.name.length < 2) throw new OrderError('Apna naam likhein.');
  if (!customer.phone) throw new OrderError('Mobile number poora likhein, jaise 0300 1234567.');
  if (customer.city.length < 2) throw new OrderError('Shehar likhein.');
  if (customer.address.length < 8) throw new OrderError('Poora pata likhein: ghar, gali, mohalla.');
  return customer;
}

/** mode "quote" returns today's real prices; otherwise the order is placed. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const pickup = body.pickup === true;
    const order = await priceOrder(readLines(body.items), pickup);
    const bill = { items: order.items, pieces: order.pieces, subtotal: order.subtotal, delivery: order.delivery.charge, total: order.total };
    if (body.mode === 'quote') return NextResponse.json(bill, { headers: { 'Cache-Control': 'no-store' } });

    if (body.website) throw new OrderError('Order nahi ho saka.'); // a field people never see; only robots fill it
    const customer = readCustomer(body.customer, pickup);
    // The browser keeps one id per try, so a double tap or a retry can never make two orders.
    const id = UUID.test(String(body.requestId)) ? String(body.requestId) : crypto.randomUUID();
    const createdAt = new Date().toISOString();
    // A preview copy shares the shop's real database, so its orders are marked and never look like a customer's.
    const preview = process.env.VERCEL_ENV === 'preview';
    if (preview) customer.notes = `TEST ORDER (nayi site ki copy se). ${customer.notes}`.trim();
    const source = preview ? 'preview-test' : 'website';
    const details = {
      customer,
      items: order.items,
      rawSubtotal: order.subtotal,
      subtotal: order.subtotal,
      deliveryCharge: order.delivery.charge,
      total: order.total,
      amountDue: order.total,
      totalItems: order.pieces,
      currency: 'PKR',
      status: 'pending',
      source,
      selfCollect: pickup,
      fulfillment: pickup ? 'self_collect' : 'delivery',
      idempotencyKey: `website-order:${id}`,
      createdAt,
    };
    try {
      await insert('orders', {
        id,
        idempotency_key: details.idempotencyKey,
        customer,
        items: order.items,
        raw_subtotal: order.subtotal,
        subtotal: order.subtotal,
        delivery_charge: order.delivery.charge,
        total: order.total,
        currency: 'PKR',
        status: 'pending',
        source,
        fulfillment: details.fulfillment,
        payload: details,
        authoritative_source: 'supabase',
        mirror_status: 'synced',
        created_at: createdAt,
      });
    } catch (error) {
      // The first try may have been saved even though the phone never heard back.
      const saved = await read<{ customer: { phone?: string } }>('orders', { select: 'id,customer', id: `eq.${id}`, limit: '1' }, { service: true }).catch(() => []);
      if (saved[0]?.customer?.phone !== customer.phone) throw error;
    }
    return NextResponse.json({ orderId: id, ...bill, name: customer.name });
  } catch (error) {
    if (error instanceof OrderError) return NextResponse.json({ error: error.message, line: error.line }, { status: 400 });
    console.error('[orders]', error instanceof DatabaseError || error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Order abhi nahi gaya. Thori der mein dobara dabayein ya WhatsApp par bhej dein.' }, { status: 503 });
  }
}

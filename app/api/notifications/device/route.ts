import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { read } from '@/lib/db';
import { getAdminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

/** Called by the PrimeHub Android app. The request shape is fixed by the app that is already on people's phones. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SECRET = /^[a-zA-Z0-9_-]{32,128}$/;
const TOKEN = /^[\w:.-]{60,4096}$/;

const reply = (status = 200) => NextResponse.json({ ok: status === 200 }, { status });
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(request: Request) {
  try {
    if (Number(request.headers.get('content-length') ?? 0) > 10_000) return reply(413);
    const data = await request.json();
    const id = String(data?.installationId ?? '');
    const secret = String(data?.installationSecret ?? '');
    const action = String(data?.action ?? '');
    if (!UUID.test(id) || !SECRET.test(secret)) return reply(400);

    const phone = getAdminDb().collection('push_installations').doc(id);
    const known = await phone.get();
    const secretHash = createHash('sha256').update(secret).digest('hex');
    if (known.exists && !same(String(known.get('secretHash') ?? ''), secretHash)) return reply(403);
    const now = new Date().toISOString();

    if (action === 'register') {
      const token = String(data?.token ?? '');
      if (!TOKEN.test(token)) return reply(400);
      const state = { token, allowed: data?.allowed === true, enabled: data?.enabled === true, environment: process.env.VERCEL_ENV === 'preview' ? 'preview' : 'production', lastOpenedAt: now, updatedAt: now };
      if (known.exists) await phone.update(state);
      else await phone.create({ ...state, secretHash, createdAt: now });
      return reply();
    }
    if (!known.exists) return reply(404);

    if (action === 'preferences') {
      await phone.update({ allowed: data?.allowed === true, enabled: data?.enabled === true, updatedAt: now });
      return reply();
    }
    if (action === 'view') {
      const path = String(data?.path ?? '');
      if (!/^\/(?!\/)[^\r\n]{0,299}$/.test(path)) return reply(400);
      const product = /^\/product\/([^/?#]+)/.exec(path)?.[1];
      await phone.update({ lastPath: path, ...(product ? { lastProductId: decodeURIComponent(product).slice(0, 150) } : {}), updatedAt: now });
      return reply();
    }
    if (action === 'purchase') {
      const orderId = String(data?.orderId ?? '');
      if (!UUID.test(orderId)) return reply(400);
      const [order] = await read('orders', { select: 'id', id: `eq.${orderId}`, limit: '1' }, { service: true });
      if (!order) return reply(404);
      await phone.update({ lastOrderAt: now, updatedAt: now });
      return reply();
    }
    // Accounts are gone from the shop; the app may still announce one, and that is fine.
    return reply(action === 'identity' ? 200 : 400);
  } catch (error) {
    console.error('[push/device]', error instanceof Error ? error.message : 'unknown');
    return reply(503);
  }
}

import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

/** The owner's upload bot sends its key in x-api-key. Returns an answer only when the key is wrong. */
export function refuseBot(request: Request) {
  const wanted = Buffer.from(process.env.PRIMEHUB_API_KEY ?? '');
  const given = Buffer.from(request.headers.get('x-api-key') ?? '');
  if (wanted.length > 0 && wanted.length === given.length && timingSafeEqual(wanted, given)) return null;
  return NextResponse.json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid or missing API key.' } }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
}

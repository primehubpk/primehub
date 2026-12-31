import 'server-only';
import { NextResponse } from 'next/server';
import { isAdmin, sameOrigin } from './adminSession';
import { FormError } from './products';

type Handler = (request: Request) => Promise<unknown>;

/** Every admin route goes through here: signed-in owner only, and changes only from the shop's own pages. */
export function admin(handler: Handler) {
  return async (request: Request) => {
    const headers = { 'Cache-Control': 'no-store' };
    if (!isAdmin(request)) return NextResponse.json({ error: 'Dobara login karein.' }, { status: 401, headers });
    if (request.method !== 'GET' && !sameOrigin(request)) return NextResponse.json({ error: 'Ye kaam sirf admin safhe se hota hai.' }, { status: 403, headers });
    try {
      return NextResponse.json((await handler(request)) ?? { ok: true }, { headers });
    } catch (error) {
      if (error instanceof FormError) return NextResponse.json({ error: error.message }, { status: 400, headers });
      console.error('[admin]', new URL(request.url).pathname, error instanceof Error ? error.message : 'unknown');
      return NextResponse.json({ error: 'Kaam nahi hua. Thori der mein dobara koshish karein.' }, { status: 503, headers });
    }
  };
}

import { NextResponse } from 'next/server';
import { verifyPrimeHubAdminRequest } from '@/lib/adminSession';
import {
  PlayerNotFoundError,
  PlayerRateLimitError,
  addPlayerComment,
  getPlayerCounts,
  hashValue,
  listPlayerComments,
  requestIpHash,
  setPlayerLike,
} from '@/lib/playerStore';

export const runtime = 'nodejs';

const ID_RE = /^[A-Za-z0-9_:.-]{1,160}$/;
const DEVICE_RE = /^[A-Za-z0-9_-]{8,64}$/;
const URL_RE = /(https?:\/\/|www\.|\.com\b|\.pk\b)/i;
// Only the shop itself may post as the shop.
const RESERVED_NAME_RE = /prime\s*hub|primehubmall|admin/i;

function cleanId(value: unknown) {
  const id = String(value || '').trim();
  return ID_RE.test(id) && !/^\.+$/.test(id) && !id.startsWith('__') ? id : '';
}

function cleanText(value: unknown, max: number) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

async function isAdmin(request: Request) {
  return verifyPrimeHubAdminRequest(request).then(Boolean).catch(() => false);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const productId = cleanId(url.searchParams.get('productId'));
  if (!productId) return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
  const wantList = url.searchParams.get('list') === '1';
  try {
    const counts = await getPlayerCounts(productId);
    const body: Record<string, unknown> = { likes: counts.likes, comments: counts.comments };
    if (wantList) {
      body.list = await listPlayerComments(productId);
      body.isAdmin = await isAdmin(request);
    }
    return NextResponse.json(body, {
      headers: { 'Cache-Control': wantList ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=3600' },
    });
  } catch (error) {
    console.warn('Player engagement read failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ likes: 0, comments: 0, list: [], unavailable: true }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || '');
    const productId = cleanId(body.productId);
    const device = String(body.deviceId || '');
    if (!productId || !DEVICE_RE.test(device)) {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }
    const deviceHash = hashValue(device, 'device');
    const ipHash = requestIpHash(request);

    if (action === 'like' || action === 'unlike') {
      const likes = await setPlayerLike(productId, deviceHash, ipHash, action === 'like');
      return NextResponse.json({ ok: true, likes });
    }

    if (action === 'comment') {
      const asAdmin = body.asAdmin === true && (await isAdmin(request));
      const name = asAdmin ? 'PrimeHub Mall' : cleanText(body.name, 40);
      const text = cleanText(body.text, 300);
      if (!name || !text) {
        return NextResponse.json({ error: 'Naam aur comment dono likhein.' }, { status: 400 });
      }
      if (!asAdmin && (URL_RE.test(text) || URL_RE.test(name))) {
        return NextResponse.json({ error: 'Comment mein links allowed nahi hain.' }, { status: 400 });
      }
      if (!asAdmin && RESERVED_NAME_RE.test(name)) {
        return NextResponse.json({ error: 'Ye naam istemal nahi ho sakta, apna naam likhein.' }, { status: 400 });
      }
      const comment = await addPlayerComment({
        productId,
        name,
        text,
        parentId: cleanId(body.parentId) || null,
        isAdmin: asAdmin,
        deviceHash,
        ipHash,
      });
      return NextResponse.json({ ok: true, comment });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    if (error instanceof PlayerRateLimitError) {
      return NextResponse.json({ error: 'Thora ruk kar dobara koshish karein.' }, { status: 429 });
    }
    if (error instanceof PlayerNotFoundError) {
      return NextResponse.json({ error: 'Ye comment ab maujood nahi.' }, { status: 404 });
    }
    console.warn('Player engagement write failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Abhi save nahi ho saka.' }, { status: 503 });
  }
}

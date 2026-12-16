import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { verifyPrimeHubAdminRequest } from '@/lib/adminSession';

export const runtime = 'nodejs';

const ID_RE = /^[A-Za-z0-9_:.-]{1,160}$/;
const DEVICE_RE = /^[A-Za-z0-9_-]{8,64}$/;
const URL_RE = /(https?:\/\/|www\.|\.com\b|\.pk\b)/i;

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

// Light per-instance throttle. It stops accidental double posts and simple floods;
// admin can delete anything unwanted from Admin > Player.
const recent = new Map<string, number[]>();
function allowComment(device: string) {
  const now = Date.now();
  const list = (recent.get(device) || []).filter((time) => now - time < 3_600_000);
  if (list.length && now - list[list.length - 1] < 15_000) return false;
  if (list.length >= 8) return false;
  list.push(now);
  recent.set(device, list);
  if (recent.size > 5000) recent.clear();
  return true;
}

function isoOf(value: any): string | null {
  try {
    return value?.toDate?.()?.toISOString?.() || (value instanceof Date ? value.toISOString() : null);
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  // Cloudflare Workers: Firestore Admin is unavailable there (see cloudflare-preview shim). Player likes,
  // comments and music are switched off on Workers until their data moves to D1/Supabase.
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return NextResponse.json({ likes: 0, comments: 0, list: [], unavailable: true }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
  const url = new URL(request.url);
  const productId = cleanId(url.searchParams.get('productId'));
  if (!productId) return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
  const wantList = url.searchParams.get('list') === '1';

  try {
    const ref = getAdminDb().collection('player_engagement').doc(productId);
    const snapshot = await ref.get();
    const data = snapshot.data() || {};
    const body: Record<string, unknown> = {
      likes: Math.max(0, Number(data.likeCount) || 0),
      comments: Math.max(0, Number(data.commentCount) || 0),
    };
    if (wantList) {
      const rows = await ref.collection('comments').orderBy('createdAt', 'desc').limit(120).get();
      body.list = rows.docs.map((doc) => {
        const row = doc.data() || {};
        return {
          id: doc.id,
          name: cleanText(row.name, 40),
          text: cleanText(row.text, 300),
          createdAt: isoOf(row.createdAt),
          parentId: row.parentId ? String(row.parentId) : null,
          isAdmin: row.isAdmin === true,
        };
      });
      body.isAdmin = await verifyPrimeHubAdminRequest(request).then(Boolean).catch(() => false);
    }
    return NextResponse.json(body, {
      headers: { 'Cache-Control': wantList ? 'no-store' : 'public, s-maxage=30, stale-while-revalidate=120' },
    });
  } catch (error) {
    console.warn('Player engagement read failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json(
      { likes: 0, comments: 0, list: [], unavailable: true },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }
}

export async function POST(request: Request) {
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return NextResponse.json({ error: 'Abhi available nahi.', unavailable: true }, { status: 503 });
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action || '');
    const productId = cleanId(body.productId);
    const device = String(body.deviceId || '');
    if (!productId || !DEVICE_RE.test(device)) {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    const db = getAdminDb();
    const ref = db.collection('player_engagement').doc(productId);

    if (action === 'like' || action === 'unlike') {
      const likeRef = ref.collection('likes').doc(device);
      const likes = await db.runTransaction(async (tx) => {
        const [engagement, like] = await Promise.all([tx.get(ref), tx.get(likeRef)]);
        let count = Math.max(0, Number(engagement.data()?.likeCount) || 0);
        if (action === 'like' && !like.exists) {
          tx.set(likeRef, { at: new Date() });
          count += 1;
          tx.set(ref, { likeCount: count }, { merge: true });
        } else if (action === 'unlike' && like.exists) {
          tx.delete(likeRef);
          count = Math.max(0, count - 1);
          tx.set(ref, { likeCount: count }, { merge: true });
        }
        return count;
      });
      return NextResponse.json({ ok: true, likes });
    }

    if (action === 'comment') {
      const asAdmin = body.asAdmin === true && (await verifyPrimeHubAdminRequest(request).then(Boolean).catch(() => false));
      const name = asAdmin ? 'PrimeHub Mall' : cleanText(body.name, 40);
      const text = cleanText(body.text, 300);
      if (!name || !text) {
        return NextResponse.json({ error: 'Naam aur comment dono likhein.' }, { status: 400 });
      }
      if (!asAdmin && (URL_RE.test(text) || URL_RE.test(name))) {
        return NextResponse.json({ error: 'Comment mein links allowed nahi hain.' }, { status: 400 });
      }
      if (!asAdmin && !allowComment(device)) {
        return NextResponse.json({ error: 'Thora ruk kar dobara comment karein.' }, { status: 429 });
      }

      // Replies are one level deep: replying to a reply attaches to the original comment.
      let parentId: string | null = null;
      const requestedParent = cleanId(body.parentId);
      if (requestedParent) {
        const parent = await ref.collection('comments').doc(requestedParent).get();
        if (!parent.exists) {
          return NextResponse.json({ error: 'Ye comment ab maujood nahi.' }, { status: 404 });
        }
        parentId = parent.data()?.parentId ? String(parent.data()?.parentId) : requestedParent;
      }

      const commentRef = ref.collection('comments').doc();
      const feedRef = db.collection('player_comment_feed').doc(commentRef.id);
      const createdAt = new Date();
      const payload = {
        productId,
        name,
        text,
        createdAt,
        parentId,
        isAdmin: asAdmin,
        device: createHash('sha256').update(device).digest('hex').slice(0, 16),
      };
      const batch = db.batch();
      batch.set(commentRef, payload);
      batch.set(feedRef, payload);
      batch.set(ref, { commentCount: FieldValue.increment(1) }, { merge: true });
      await batch.commit();
      return NextResponse.json({
        ok: true,
        comment: { id: commentRef.id, name, text, createdAt: createdAt.toISOString(), parentId, isAdmin: asAdmin },
      });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (error) {
    console.warn('Player engagement write failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Abhi save nahi ho saka.' }, { status: 503 });
  }
}

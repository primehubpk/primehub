import { NextResponse } from 'next/server';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { verifyPrimeHubAdminRequest } from '@/lib/adminSession';
import { MAX_AUDIO_BYTES, audioExtensionFor, uploadAudioToR2 } from '@/lib/playerAudioR2';

export const runtime = 'nodejs';

const ID_RE = /^[A-Za-z0-9_:.-]{1,160}$/;

function isoOf(value: any): string | null {
  try {
    return value?.toDate?.()?.toISOString?.() || null;
  } catch {
    return null;
  }
}

async function requireAdmin(request: Request) {
  return (await verifyPrimeHubAdminRequest(request)) ? null : NextResponse.json({ error: 'Admin login required.' }, { status: 401 });
}

export async function GET(request: Request) {
  // Workers: refuse before any R2 upload so no orphaned audio files are left behind.
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return NextResponse.json({ error: 'Player music/comments admin is not available on the live server yet.' }, { status: 503 });
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const db = getAdminDb();
    const [trackRows, commentRows] = await Promise.all([
      db.collection('player_tracks').orderBy('createdAt', 'desc').limit(200).get(),
      db.collection('player_comment_feed').orderBy('createdAt', 'desc').limit(60).get(),
    ]);
    return NextResponse.json({
      tracks: trackRows.docs.map((doc) => {
        const row = doc.data() || {};
        return { id: doc.id, title: String(row.title || ''), kind: row.kind === 'naat' ? 'naat' : 'song', url: String(row.url || ''), active: row.active !== false };
      }),
      comments: commentRows.docs.map((doc) => {
        const row = doc.data() || {};
        return { id: doc.id, productId: String(row.productId || ''), name: String(row.name || ''), text: String(row.text || ''), createdAt: isoOf(row.createdAt) };
      }),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Admin player read failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Player data load nahi ho saka.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  // Workers: refuse before any R2 upload so no orphaned audio files are left behind.
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return NextResponse.json({ error: 'Player music/comments admin is not available on the live server yet.' }, { status: 503 });
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const form = await request.formData();
    const file = form.get('file');
    const title = String(form.get('title') || '').trim().slice(0, 80);
    const kind = form.get('kind') === 'naat' ? 'naat' : 'song';
    if (!(file instanceof File)) return NextResponse.json({ error: 'Audio file chunein.' }, { status: 400 });
    if (!title) return NextResponse.json({ error: 'Track ka naam likhein.' }, { status: 400 });
    const ext = audioExtensionFor(file.name);
    if (!ext) return NextResponse.json({ error: 'Sirf mp3, m4a, aac, ogg, wav ya webm audio allowed hai.' }, { status: 400 });
    if (file.size > MAX_AUDIO_BYTES) return NextResponse.json({ error: 'Audio 15MB se chhoti honi chahiye.' }, { status: 400 });

    const url = await uploadAudioToR2(Buffer.from(await file.arrayBuffer()), file.name, ext);
    const ref = getAdminDb().collection('player_tracks').doc();
    await ref.set({ title, kind, url, active: true, createdAt: new Date() });
    return NextResponse.json({ ok: true, track: { id: ref.id, title, kind, url, active: true } });
  } catch (error) {
    console.warn('Admin player upload failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Upload nahi ho saka. R2 settings check karein.' }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  // Workers: refuse before any R2 upload so no orphaned audio files are left behind.
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return NextResponse.json({ error: 'Player music/comments admin is not available on the live server yet.' }, { status: 503 });
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const id = String(url.searchParams.get('id') || '');
    if (!ID_RE.test(id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });
    const db = getAdminDb();

    if (type === 'track') {
      await db.collection('player_tracks').doc(id).delete();
      return NextResponse.json({ ok: true });
    }
    if (type === 'comment') {
      const productId = String(url.searchParams.get('productId') || '');
      if (!ID_RE.test(productId)) return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
      const ref = db.collection('player_engagement').doc(productId);
      const batch = db.batch();
      batch.delete(ref.collection('comments').doc(id));
      batch.delete(db.collection('player_comment_feed').doc(id));
      batch.set(ref, { commentCount: FieldValue.increment(-1) }, { merge: true });
      await batch.commit();
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: 'Unknown type.' }, { status: 400 });
  } catch (error) {
    console.warn('Admin player delete failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Delete nahi ho saka.' }, { status: 503 });
  }
}

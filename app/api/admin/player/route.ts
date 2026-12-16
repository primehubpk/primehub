import { NextResponse } from 'next/server';
import { verifyPrimeHubAdminRequest } from '@/lib/adminSession';
import { MAX_AUDIO_BYTES, audioExtensionFor, deleteAudioFromR2, uploadAudioToR2 } from '@/lib/playerAudioR2';
import {
  PlayerNotFoundError,
  addPlayerTrack,
  deletePlayerComment,
  deletePlayerTrack,
  listPlayerTracks,
  listRecentPlayerComments,
} from '@/lib/playerStore';

export const runtime = 'nodejs';

const ID_RE = /^[A-Za-z0-9_:.-]{1,160}$/;

async function requireAdmin(request: Request) {
  return (await verifyPrimeHubAdminRequest(request)) ? null : NextResponse.json({ error: 'Admin login required.' }, { status: 401 });
}

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const [tracks, comments] = await Promise.all([listPlayerTracks(false), listRecentPlayerComments(60)]);
    return NextResponse.json({
      tracks: tracks.map(({ id, title, kind, url, active }) => ({ id, title, kind, url, active })),
      comments,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.warn('Admin player read failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Player data load nahi ho saka.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  let uploadedKey: string | null = null;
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

    const { url, key } = await uploadAudioToR2(Buffer.from(await file.arrayBuffer()), file.name, ext);
    uploadedKey = key;
    const track = await addPlayerTrack({ title, kind, url, r2Key: key });
    uploadedKey = null;
    return NextResponse.json({ ok: true, track: { id: track.id, title, kind, url, active: true } });
  } catch (error) {
    // Never leave an orphaned audio file when saving the track row failed.
    if (uploadedKey) await deleteAudioFromR2(uploadedKey).catch(() => undefined);
    console.warn('Admin player upload failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Upload nahi ho saka. Dobara koshish karein.' }, { status: 503 });
  }
}

export async function DELETE(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  try {
    const url = new URL(request.url);
    const type = url.searchParams.get('type');
    const id = String(url.searchParams.get('id') || '');
    if (!ID_RE.test(id)) return NextResponse.json({ error: 'Invalid id.' }, { status: 400 });

    if (type === 'track') {
      const key = await deletePlayerTrack(id);
      if (key) await deleteAudioFromR2(key).catch(() => undefined);
      return NextResponse.json({ ok: true });
    }
    if (type === 'comment') {
      const productId = String(url.searchParams.get('productId') || '');
      if (!ID_RE.test(productId)) return NextResponse.json({ error: 'Invalid product.' }, { status: 400 });
      await deletePlayerComment(productId, id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: 'Unknown type.' }, { status: 400 });
  } catch (error) {
    if (error instanceof PlayerNotFoundError) return NextResponse.json({ error: 'Ye cheez ab maujood nahi.' }, { status: 404 });
    console.warn('Admin player delete failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ error: 'Delete nahi ho saka.' }, { status: 503 });
  }
}

import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const rows = await getAdminDb().collection('player_tracks').orderBy('createdAt', 'desc').limit(200).get();
    const tracks = rows.docs
      .map((doc) => ({ id: doc.id, ...(doc.data() || {}) } as any))
      .filter((track) => track.active !== false && typeof track.url === 'string' && track.url)
      .map((track) => ({
        id: String(track.id),
        title: String(track.title || 'Track').slice(0, 80),
        kind: track.kind === 'naat' ? 'naat' : 'song',
        url: String(track.url),
      }));
    return NextResponse.json(
      { tracks },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } },
    );
  } catch (error) {
    console.warn('Player music read failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ tracks: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

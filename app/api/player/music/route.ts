import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebaseAdmin';

export const runtime = 'nodejs';

export async function GET() {
  // Cloudflare Workers: Firestore Admin is unavailable there (see cloudflare-preview shim). Player likes,
  // comments and music are switched off on Workers until their data moves to D1/Supabase.
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') return NextResponse.json({ tracks: [] }, { headers: { 'Cache-Control': 'public, s-maxage=300' } });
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

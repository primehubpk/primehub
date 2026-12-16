import { NextResponse } from 'next/server';
import { listPlayerTracks } from '@/lib/playerStore';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const tracks = (await listPlayerTracks(true))
      .filter((track) => typeof track.url === 'string' && track.url)
      .map((track) => ({ id: track.id, title: String(track.title || 'Track').slice(0, 80), kind: track.kind, url: track.url }));
    return NextResponse.json(
      { tracks },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } },
    );
  } catch (error) {
    console.warn('Player music read failed', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ tracks: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

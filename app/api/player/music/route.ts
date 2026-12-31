import { NextResponse } from 'next/server';
import { getTracks } from '@/lib/music';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const tracks = (await getTracks()).map(({ id, title, url }) => ({ id, title, url }));
    return NextResponse.json({ tracks }, { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=86400' } });
  } catch {
    return NextResponse.json({ tracks: [] }, { headers: { 'Cache-Control': 'no-store' } });
  }
}

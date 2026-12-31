import { NextResponse } from 'next/server';
import { getStore } from '@/lib/store';

/** Everything the search and filters need, served from Vercel's edge so it costs almost no function time. */
export async function GET() {
  try {
    const { cards } = await getStore();
    return NextResponse.json({ cards }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400' } });
  } catch {
    return NextResponse.json({ error: 'Abhi list nahi khul rahi.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

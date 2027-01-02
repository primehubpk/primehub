import { NextResponse } from 'next/server';
import { getStore } from '@/lib/store';

// Made once and then given out by Vercel's edge like a file, so a search costs no function and no
// database. A save in the admin makes it anew; if the database is down then, the last one stays.
export const dynamic = 'force-static';
export const revalidate = 86400;

/** Everything the search and filters need. */
export async function GET() {
  const { cards } = await getStore();
  return NextResponse.json({ cards });
}

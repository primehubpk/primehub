import { NextResponse } from 'next/server';
import { refuseBot } from '@/lib/botAuth';
import { refreshStore } from '@/lib/store';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  const refused = refuseBot(request);
  if (refused) return refused;
  refreshStore();
  return NextResponse.json({ success: true, revalidated: true });
}

import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/adminSession';
import { insertOnce } from '@/lib/db';
import { pakistanDay } from '@/lib/push';

export const runtime = 'nodejs';

const SOURCES = ['direct', 'google', 'tiktok', 'facebook', 'instagram', 'whatsapp', 'youtube', 'other'];
const ROBOT = /bot|crawl|spider|preview|headless|lighthouse|facebookexternalhit|monitor|curl|wget/i;

/** One row per phone per day. The owner's own visits, robots and test copies are not counted. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const device = String(body?.deviceId ?? '');
  if (!/^[a-zA-Z0-9._:-]{8,160}$/.test(device)) return NextResponse.json({ ok: false }, { status: 400 });
  if (process.env.VERCEL_ENV === 'preview' || ROBOT.test(request.headers.get('user-agent') ?? '') || isAdmin(request)) return NextResponse.json({ ok: true });
  try {
    await insertOnce('daily_unique_visitors', {
      visit_day: pakistanDay(new Date()),
      device_hash: createHash('sha256').update(device).digest('hex').slice(0, 40),
      source: SOURCES.includes(body.source) ? body.source : 'other',
      country: request.headers.get('x-vercel-ip-country') ?? 'unknown',
    }, 'visit_day,device_hash');
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[visit]', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

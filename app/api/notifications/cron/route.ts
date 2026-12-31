import { createHash, timingSafeEqual } from 'node:crypto';
import { FieldPath, type QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { NextResponse } from 'next/server';
import { getAdminDb, getAdminMessaging } from '@/lib/firebaseAdmin';
import { choosePush, pakistanDay, pakistanHour, SEND_HOUR, type PushDevice, type PushPeriod } from '@/lib/push';
import { getStore } from '@/lib/store';

export const runtime = 'nodejs';
export const maxDuration = 60;

const PAGE = 100;
const MAX_PAGES = 20;

function authorized(request: Request) {
  const secret = Buffer.from(`Bearer ${process.env.CRON_SECRET ?? ''}`);
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  return secret.length > 12 && secret.length === given.length && timingSafeEqual(secret, given);
}

export async function GET(request: Request) {
  if (!authorized(request)) return new NextResponse('Unauthorized', { status: 401 });
  const params = new URL(request.url).searchParams;
  const period = params.get('period') as PushPeriod;
  if (!(period in SEND_HOUR)) return new NextResponse('Invalid period', { status: 400 });
  const now = new Date();
  const dryRun = params.get('dryRun') === '1';
  if (!dryRun && (process.env.VERCEL_ENV !== 'production' || pakistanHour(now) !== SEND_HOUR[period])) {
    return new NextResponse('Only the scheduled time on the live site may send', { status: 403 });
  }

  const result = { scanned: 0, sent: 0, skipped: 0, failed: 0, dryRun };
  try {
    const { cards } = await getStore();
    const db = getAdminDb();
    const day = pakistanDay(now);
    let last: QueryDocumentSnapshot | undefined;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const query = db.collection('push_installations').where('enabled', '==', true).orderBy(FieldPath.documentId()).limit(PAGE);
      const batch = await (last ? query.startAfter(last) : query).get();
      last = batch.docs.at(-1);
      for (const phone of batch.docs) {
        result.scanned += 1;
        const device = phone.data() as PushDevice & { token?: string; allowed?: boolean; environment?: string };
        const content = device.token && device.allowed && device.environment === 'production' ? choosePush(period, now, phone.id, device, cards) : null;
        if (!content || dryRun) { result.skipped += 1; continue; }

        // The receipt is written first, so a second run of the same hour can never send twice.
        const receipt = db.collection('push_delivery_log').doc(createHash('sha256').update(`install:${phone.id}:${day}:${period}`).digest('hex'));
        try {
          await receipt.create({ installationId: phone.id, day, slot: period, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 90 * 86_400_000), status: 'reserved' });
        } catch { result.skipped += 1; continue; }
        try {
          await getAdminMessaging().send({ token: device.token!, data: { ...content, slot: period, day }, android: { priority: 'high', ttl: 1_800_000 } });
          await receipt.update({ status: 'sent', sentAt: new Date().toISOString() });
          result.sent += 1;
        } catch (error) {
          result.failed += 1;
          const code = String((error as { code?: string }).code ?? '');
          if (/registration-token-not-registered|invalid-registration-token/.test(code)) await phone.ref.update({ enabled: false, updatedAt: now.toISOString() });
          else await receipt.delete().catch(() => undefined);
          console.error('[push]', code || 'send failed');
        }
      }
      if (batch.size < PAGE) break;
    }
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[push] run failed:', error instanceof Error ? error.message : 'unknown');
    return new NextResponse('Notification run failed', { status: 503 });
  }
}

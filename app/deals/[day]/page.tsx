import { redirect } from 'next/navigation';
import { WEEKDAY_ORDER } from '@/lib/weeklyDealUtils';
import type { Weekday } from '@/lib/types';

// Resolve legacy day-specific links at request time. Static generation was
// turning the redirect into a cached 404 on the Cloudflare asset path.
export const dynamic = 'force-dynamic';

export default async function LegacyDayDealPage({
  params,
}: {
  params: Promise<{ day: string }>;
}) {
  const { day } = await params;
  const normalized = String(day || '').toLowerCase();
  const selectedDay = WEEKDAY_ORDER.includes(normalized as Weekday) ? normalized : '';
  redirect(selectedDay ? `/weekly-deals?day=${selectedDay}` : '/weekly-deals');
}

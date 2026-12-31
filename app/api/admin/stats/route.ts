import { admin } from '@/lib/adminRoute';
import { count } from '@/lib/db';
import { pakistanDay } from '@/lib/push';

export const runtime = 'nodejs';

export const GET = admin(async () => {
  const today = pakistanDay(new Date());
  const weekAgo = pakistanDay(new Date(Date.now() - 6 * 86_400_000));
  const visits = (from: string) => count('daily_unique_visitors', { select: 'visit_day', visit_day: `gte.${from}` }).catch(() => null);
  const [visitsToday, visitsWeek, newOrders] = await Promise.all([visits(today), visits(weekAgo), count('orders', { status: 'eq.pending' })]);
  return { visitsToday, visitsWeek, newOrders };
});

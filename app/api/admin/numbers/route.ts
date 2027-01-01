import { admin } from '@/lib/adminRoute';
import { readAll } from '@/lib/db';
import { numberOf } from '@/lib/designNumbers';

export const runtime = 'nodejs';

/** Design numbers for the owner's own screen; customers never receive them. */
export const GET = admin(async () => {
  const rows = await readAll<{ id: string; no: unknown }>('products', { select: 'id,no:payload->designNo' }, { service: true });
  return { numbers: Object.fromEntries(rows.map((row) => [row.id, numberOf(row.id, row.no)]).filter(([, no]) => no)) };
});

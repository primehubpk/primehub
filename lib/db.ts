import 'server-only';

/** The store has one database (Supabase). Everything talks to it through these few calls. */
type Row = Record<string, unknown>;
type ReadOptions = { fresh?: boolean; service?: boolean };

function env(...names: string[]) {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return '';
}

export class DatabaseError extends Error {
  /** `passing`: the same call may well work a moment later. */
  passing: boolean;
  constructor(message: string, passing = false) { super(message); this.passing = passing; }
}

function config(service: boolean) {
  const url = env('SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '');
  const secret = env('SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_KEY');
  const open = env('SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY', 'NEXT_PUBLIC_SUPABASE_ANON_KEY');
  const key = service ? secret : open || secret;
  if (!url || !key) throw new DatabaseError('Database is not configured.');
  return { url, key };
}

async function call(path: string, init: RequestInit = {}, service = true) {
  const { url, key } = config(service);
  const response = await fetch(`${url}/rest/v1/${path}`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new DatabaseError(`Database ${init.method ?? 'GET'} ${path.split('?')[0]} failed (${response.status}).`, response.status >= 500 || response.status === 429 || response.status === 408);
  return response;
}

/** Waits between tries. A build has time; a visitor does not. */
const building = process.env.NEXT_PHASE === 'phase-production-build';
const WAITS = building ? [1000, 3000, 6000, 10000, 15000] : [500];
const pause = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** The database is slow or away for a moment now and then, so a read that failed is tried again. */
export async function read<T = Row>(table: string, query: Record<string, string>, options: ReadOptions = {}): Promise<T[]> {
  for (let tried = 0; ; tried += 1) {
    try {
      const response = await call(`${table}?${new URLSearchParams(query)}`, building ? { signal: AbortSignal.timeout(20000) } : {}, options.service ?? false);
      return (await response.json()) as T[];
    } catch (error) {
      if ((error instanceof DatabaseError && !error.passing) || tried >= WAITS.length) throw error;
      await pause(WAITS[tried]);
    }
  }
}

/** Reads in steps, because one answer never holds more than 1000 rows. */
export async function readAll<T = Row>(table: string, query: Record<string, string>, options: ReadOptions = {}): Promise<T[]> {
  const step = 1000;
  const rows: T[] = [];
  for (let offset = 0; ; offset += step) {
    const page = await read<T>(table, { order: 'id', ...query, limit: String(step), offset: String(offset) }, options);
    rows.push(...page);
    if (page.length < step) return rows;
  }
}

export async function insert(table: string, row: Row) {
  await call(table, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
}

export async function upsert(table: string, row: Row | Row[], conflict = 'id') {
  await call(`${table}?on_conflict=${conflict}`, {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(row),
  });
}

export async function insertOnce(table: string, row: Row, conflict: string) {
  await call(`${table}?on_conflict=${conflict}`, {
    method: 'POST',
    headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify(row),
  });
}

export async function patch(table: string, query: Record<string, string>, row: Row) {
  await call(`${table}?${new URLSearchParams(query)}`, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row) });
}

export async function remove(table: string, ids: string[]) {
  for (let i = 0; i < ids.length; i += 50) {
    await call(`${table}?${new URLSearchParams({ id: inList(ids.slice(i, i + 50)) })}`, { method: 'DELETE' });
  }
}

export async function count(table: string, query: Record<string, string>) {
  const response = await call(`${table}?${new URLSearchParams({ select: 'id', ...query, limit: '1' })}`, { headers: { Prefer: 'count=exact' } });
  return Number(response.headers.get('content-range')?.split('/')[1] ?? 0);
}

export async function rpc<T>(name: string, args: Row): Promise<T | null> {
  const response = await call(`rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : null;
}

export const inList = (ids: string[]) => `in.(${ids.map((id) => `"${id.replace(/["\\]/g, '')}"`).join(',')})`;

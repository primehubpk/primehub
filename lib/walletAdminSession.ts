import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const WALLET_ADMIN_COOKIE = 'primehub_wallet_admin_session';
export const SESSION_SECONDS = 60 * 60 * 24 * 400;
const PASSWORD_ITERATIONS = 310_000;
const PASSWORD_HASH_BYTES = 32;
type AdminCredentialRow = { password_hash: string; password_salt: string; password_iterations: number };
type AdminD1Statement = {
  bind(...values: (string | number)[]): { first<T>(): Promise<T | null>; run(): Promise<unknown> };
  first<T>(): Promise<T | null>;
};
type AdminD1Database = { prepare(query: string): AdminD1Statement };

function sessionSecret(): Buffer {
  const root = String(process.env.SALAR_KEYS_ENCRYPTION_KEY || process.env.ADMIN_SESSION_SECRET || '').trim();
  if (root.length < 32) throw new Error('Admin session signing is not configured.');
  return createHmac('sha256', root).update('primehub:wallet-admin:session-hmac:v3').digest();
}

async function adminDb(): Promise<AdminD1Database> {
  const { env } = await getCloudflareContext({ async: true });
  const db = (env as typeof env & { ADMIN_AUTH_DB?: AdminD1Database }).ADMIN_AUTH_DB;
  if (!db) throw new Error('Admin credential database is not configured.');
  return db;
}

function encode(value: Uint8Array): string {
  return Buffer.from(value).toString('base64url');
}

function decode(value: string): Uint8Array {
  return new Uint8Array(Buffer.from(value, 'base64url'));
}

async function derivePasswordHash(password: string, salt: Uint8Array, iterations = PASSWORD_ITERATIONS): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new Uint8Array(salt).buffer as ArrayBuffer, iterations },
    key,
    PASSWORD_HASH_BYTES * 8,
  );
  return new Uint8Array(bits);
}

// Off Cloudflare Workers (e.g. Vercel) there is no D1 binding, so the admin
// credential lives in Supabase (bcrypt via the service-role-only RPCs
// verify_admin_password / set_admin_password).
function onWorker(): boolean {
  return process.env.PH_CLOUDFLARE_WORKER === 'true';
}

function supabaseAdminConfig() {
  let url = String(process.env.SUPABASE_URL || '').trim();
  while (url.endsWith('/')) url = url.slice(0, -1);
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || key.length < 32) throw new Error('Admin credential storage is not configured.');
  return { url, key };
}

async function supabaseAdminRpc(functionName: 'verify_admin_password' | 'set_admin_password', password: string) {
  const { url, key } = supabaseAdminConfig();
  const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_password: password }),
  });
  if (!response.ok) throw new Error(`Admin credential storage unavailable (${response.status}).`);
  return response;
}

async function supabaseHasCredential(): Promise<boolean> {
  const { url, key } = supabaseAdminConfig();
  const response = await fetch(`${url}/rest/v1/admin_login_credentials?id=eq.primary&select=id&password_hash=not.is.null&limit=1`, {
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Admin credential storage unavailable (${response.status}).`);
  return ((await response.json()) as unknown[]).length > 0;
}

// Keep the Supabase copy in step with D1 so the same password works on Vercel.
async function mirrorPasswordToSupabase(password: string) {
  try {
    const same = await (await supabaseAdminRpc('verify_admin_password', password)).json();
    if (same !== true) await supabaseAdminRpc('set_admin_password', password);
  } catch (error) {
    console.warn('[admin] Supabase credential mirror skipped:', error instanceof Error ? error.message : error);
  }
}

async function storedCredential() {
  const db = await adminDb();
  return db.prepare(
    'SELECT password_hash, password_salt, password_iterations FROM admin_credentials WHERE id = 1 LIMIT 1',
  ).first<{ password_hash: string; password_salt: string; password_iterations: number }>();
}

function matchesBootstrapPassword(password: string): boolean {
  const configured = String(process.env.ADMIN_BOOTSTRAP_PASSWORD || '');
  if (!configured || configured.length !== password.length) return false;
  return timingSafeEqual(Buffer.from(configured), Buffer.from(password));
}

export async function adminPasswordMatches(password: string): Promise<boolean> {
  if (!password || password.length > 72) return false;
  if (!onWorker()) {
    // The owner's master password (ADMIN_BOOTSTRAP_PASSWORD in Vercel) always opens the panel,
    // so a changed/forgotten stored password or a Supabase hiccup can never lock the owner out.
    if (matchesBootstrapPassword(password)) return true;
    try {
      if (!(await supabaseHasCredential())) return false;
      return (await (await supabaseAdminRpc('verify_admin_password', password)).json()) === true;
    } catch (error) {
      console.warn('[admin] stored password check unavailable:', error instanceof Error ? error.message : error);
      return false;
    }
  }
  const credential = await storedCredential();
  if (!credential) return matchesBootstrapPassword(password);
  const expected = decode(credential.password_hash);
  const salt = decode(credential.password_salt);
  if (expected.length !== PASSWORD_HASH_BYTES || salt.length < 16
    || credential.password_iterations < 100_000 || credential.password_iterations > 1_000_000) return false;
  const actual = await derivePasswordHash(password, salt, credential.password_iterations);
  const ok = actual.length === expected.length && timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
  if (ok) await mirrorPasswordToSupabase(password);
  return ok;
}

export async function setAdminPassword(password: string) {
  if (password.length < 8 || password.length > 72) {
    throw new Error('New admin password must contain 8–72 characters.');
  }
  if (!onWorker()) {
    await supabaseAdminRpc('set_admin_password', password);
    return;
  }
  const salt = randomBytes(16);
  const hash = await derivePasswordHash(password, salt);
  await mirrorPasswordToSupabase(password);
  const db = await adminDb();
  await db.prepare(
    'INSERT INTO admin_credentials (id, password_hash, password_salt, password_iterations, updated_at) VALUES (1, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(id) DO UPDATE SET password_hash = excluded.password_hash, password_salt = excluded.password_salt, password_iterations = excluded.password_iterations, updated_at = CURRENT_TIMESTAMP',
  ).bind(encode(hash), encode(salt), PASSWORD_ITERATIONS).run();
}

export function issueWalletAdminSession(now = Math.floor(Date.now() / 1000)) {
  const payload = `${randomBytes(24).toString('base64url')}.${now}`;
  const signature = createHmac('sha256', sessionSecret())
    .update(`wallet-admin:${payload}`).digest('base64url');
  return `${payload}.${signature}`;
}

export function authorizedWalletAdmin(request: Request, now = Math.floor(Date.now() / 1000)) {
  let key: Buffer;
  try { key = sessionSecret(); } catch { return false; }
  const token = (request.headers.get('cookie') || '').split(';').map(v => v.trim())
    .find(v => v.startsWith(`${WALLET_ADMIN_COOKIE}=`))?.slice(WALLET_ADMIN_COOKIE.length + 1) || '';
  const [nonce, issued, signature, extra] = token.split('.');
  if (extra || !/^[A-Za-z0-9_-]{32}$/.test(nonce || '') || !/^\d+$/.test(issued || '') || !signature) return false;
  const age = now - Number(issued);
  if (age < 0 || age >= SESSION_SECONDS) return false;
  const expected = createHmac('sha256', key)
    .update(`wallet-admin:${nonce}.${issued}`).digest('base64url');
  return expected.length === signature.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export function walletAdminCookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: SESSION_SECONDS };
}

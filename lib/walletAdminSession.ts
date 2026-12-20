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

async function storedCredential() {
  const db = await adminDb();
  return db.prepare(
    'SELECT password_hash, password_salt, password_iterations FROM admin_credentials WHERE id = 1 LIMIT 1',
  ).first<AdminCredentialRow>();
}

function matchesBootstrapPassword(password: string): boolean {
  const configured = String(process.env.ADMIN_BOOTSTRAP_PASSWORD || '');
  if (!configured || configured.length !== password.length) return false;
  return timingSafeEqual(Buffer.from(configured), Buffer.from(password));
}

async function matchesStoredCredential(password: string, credential: AdminCredentialRow | null): Promise<boolean> {
  if (!credential) return false;
  const expected = decode(credential.password_hash);
  const salt = decode(credential.password_salt);
  if (expected.length !== PASSWORD_HASH_BYTES || salt.length < 16
    || credential.password_iterations < 100_000 || credential.password_iterations > 1_000_000) return false;
  const actual = await derivePasswordHash(password, salt, credential.password_iterations);
  return actual.length === expected.length && timingSafeEqual(Buffer.from(actual), Buffer.from(expected));
}

/**
 * One-time, race-safe migration of the configured bootstrap password into D1.
 * INSERT OR IGNORE ensures a concurrent login cannot overwrite a credential
 * that another request has already established. D1 stores only a salted PBKDF2 hash.
 */
async function persistBootstrapPassword(password: string): Promise<boolean> {
  if (!password || password.length > 72) return false;
  const salt = randomBytes(16);
  const hash = await derivePasswordHash(password, salt);
  const db = await adminDb();
  await db.prepare(
    'INSERT OR IGNORE INTO admin_credentials (id, password_hash, password_salt, password_iterations, updated_at) VALUES (1, ?, ?, ?, CURRENT_TIMESTAMP)',
  ).bind(encode(hash), encode(salt), PASSWORD_ITERATIONS).run();
  // Read back the winning row so concurrent requests cannot overwrite credentials.
  return matchesStoredCredential(password, await storedCredential());
}

export async function adminPasswordMatches(password: string): Promise<boolean> {
  if (!password || password.length > 72) return false;
  const credential = await storedCredential();
  if (credential) return matchesStoredCredential(password, credential);
  // Keep the existing password, but require it to be durably stored before login succeeds.
  if (!matchesBootstrapPassword(password)) return false;
  return persistBootstrapPassword(password);
}

export async function setAdminPassword(password: string) {
  if (password.length < 12 || password.length > 72) {
    throw new Error('New admin password must contain 12–72 characters.');
  }
  const salt = randomBytes(16);
  const hash = await derivePasswordHash(password, salt);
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
  return { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const, path: '/', maxAge: SESSION_SECONDS };
}

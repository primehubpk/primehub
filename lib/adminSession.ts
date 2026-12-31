import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { read, rpc } from './db';

export const ADMIN_COOKIE = 'primehub_wallet_admin_session';
const SESSION_SECONDS = 60 * 60 * 24 * 400;

function secret() {
  const root = (process.env.SALAR_KEYS_ENCRYPTION_KEY || process.env.ADMIN_SESSION_SECRET || '').trim();
  if (root.length < 32) throw new Error('Admin session signing is not configured.');
  return createHmac('sha256', root).update('primehub:wallet-admin:session-hmac:v3').digest();
}

const sign = (payload: string, key: Buffer) => createHmac('sha256', key).update(`wallet-admin:${payload}`).digest('base64url');

function same(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function passwordMatches(password: string) {
  if (!password || password.length > 72) return false;
  // The owner's master password in Vercel always opens the panel, so a database hiccup never locks him out.
  const master = process.env.ADMIN_BOOTSTRAP_PASSWORD ?? '';
  if (master && same(master, password)) return true;
  try {
    const stored = await read('admin_login_credentials', { select: 'id', id: 'eq.primary', password_hash: 'not.is.null', limit: '1' }, { service: true });
    return stored.length > 0 && (await rpc<boolean>('verify_admin_password', { p_password: password })) === true;
  } catch (error) {
    console.warn('[admin] stored password check unavailable:', error instanceof Error ? error.message : 'unknown');
    return false;
  }
}

export const setPassword = (password: string) => rpc('set_admin_password', { p_password: password });

export function newSession(now = Math.floor(Date.now() / 1000)) {
  const payload = `${randomBytes(24).toString('base64url')}.${now}`;
  return `${payload}.${sign(payload, secret())}`;
}

export function sessionIsValid(token: string | undefined, now = Math.floor(Date.now() / 1000)) {
  const [nonce, issued, signature, extra] = (token ?? '').split('.');
  if (extra || !/^[A-Za-z0-9_-]{32}$/.test(nonce ?? '') || !/^\d+$/.test(issued ?? '') || !signature) return false;
  const age = now - Number(issued);
  if (age < 0 || age >= SESSION_SECONDS) return false;
  try {
    return same(sign(`${nonce}.${issued}`, secret()), signature);
  } catch {
    return false;
  }
}

export function isAdmin(request: Request) {
  const cookie = (request.headers.get('cookie') ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${ADMIN_COOKIE}=`));
  return sessionIsValid(cookie?.slice(ADMIN_COOKIE.length + 1));
}

/** Admin changes must come from the store's own pages, not from a form on another site. */
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return Boolean(origin && host && new URL(origin).host === host);
  } catch {
    return false;
  }
}

export function sessionCookie(value: string) {
  return {
    name: ADMIN_COOKIE,
    value,
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    maxAge: value ? SESSION_SECONDS : 0,
  };
}

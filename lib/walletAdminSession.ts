import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const WALLET_ADMIN_COOKIE = 'primehub_wallet_admin_session';
// Browsers cap persistent cookies at 400 days; explicit Logout clears the cookie.
export const SESSION_SECONDS = 60 * 60 * 24 * 400;

function sessionSecret(): Buffer {
  // Derive a purpose-specific signing key from an existing server-only secret.
  // Rotating the source secret intentionally invalidates all remembered sessions.
  const root = String(process.env.SALAR_KEYS_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (root.length < 32) throw new Error('Admin session signing is not configured.');
  return createHmac('sha256', root).update('primehub:wallet-admin:session-hmac:v2').digest();
}

async function adminCredentialRpc(functionName: string, password: string) {
  let url = String(process.env.SUPABASE_URL || '').trim();
  while (url.endsWith('/')) url = url.slice(0, -1);
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || key.length < 32) throw new Error('Admin credential storage is not configured.');

  const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(3000),
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_password: password }),
  });
  if (!response.ok) throw new Error(`Admin credential storage unavailable (${response.status}).`);
  return response;
}

async function bootstrapPasswordIsActive(): Promise<boolean> {
  let url = String(process.env.SUPABASE_URL || '').trim();
  while (url.endsWith('/')) url = url.slice(0, -1);
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || key.length < 32) return false;
  const response = await fetch(`${url}/rest/v1/admin_login_credentials?id=eq.primary&select=bootstrap_reset_used&limit=1`, {
    method: 'GET',
    cache: 'no-store',
    signal: AbortSignal.timeout(3000),
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok) throw new Error(`Admin credential storage unavailable (${response.status}).`);
  const rows = await response.json() as Array<{ bootstrap_reset_used?: boolean }>;
  return rows[0]?.bootstrap_reset_used === true;
}

function matchesBootstrapPassword(password: string): boolean {
  const configured = String(process.env.ADMIN_BOOTSTRAP_PASSWORD || '');
  if (!configured || configured.length !== password.length) return false;
  return timingSafeEqual(Buffer.from(configured), Buffer.from(password));
}

export async function adminPasswordMatches(password: string): Promise<boolean> {
  if (!password || password.length > 72) return false;
  const response = await adminCredentialRpc('verify_admin_password', password);
  if ((await response.json()) === true) return true;
  return matchesBootstrapPassword(password) && await bootstrapPasswordIsActive();
}

export async function setAdminPassword(password: string) {
  if (password.length < 12 || password.length > 72) {
    throw new Error('New admin password must contain 12–72 characters.');
  }
  await adminCredentialRpc('set_admin_password', password);

  // Disable the temporary Worker-secret login only after the permanent password
  // has been stored successfully. The next login must use the new DB password.
  let url = String(process.env.SUPABASE_URL || '').trim();
  while (url.endsWith('/')) url = url.slice(0, -1);
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const response = await fetch(`${url}/rest/v1/admin_login_credentials?id=eq.primary`, {
    method: 'PATCH',
    cache: 'no-store',
    signal: AbortSignal.timeout(3000),
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ bootstrap_reset_used: false, updated_at: new Date().toISOString() }),
  });
  if (!response.ok) throw new Error(`Unable to disable temporary Admin login (${response.status}).`);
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

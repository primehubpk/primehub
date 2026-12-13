import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import crypto from 'node:crypto';

function loadAdminSession() {
  let storedPassword = 'existing-database-password';
  const env = {
    SUPABASE_URL: 'https://primehub-test.supabase.co/',
    SUPABASE_SERVICE_ROLE_KEY: 's'.repeat(64),
    SALAR_KEYS_ENCRYPTION_KEY: 'k'.repeat(64),
    ADMIN_BOOTSTRAP_PASSWORD: 'junaid00',
    NODE_ENV: 'production',
  };
  let bootstrapActive = true;
  const fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const body = init.body ? JSON.parse(String(init.body)) : {};
    if (url.pathname === '/rest/v1/rpc/verify_admin_password') {
      return Response.json(body.p_password === storedPassword);
    }
    if (url.pathname === '/rest/v1/rpc/set_admin_password') {
      storedPassword = body.p_password;
      return new Response(null, { status: 204 });
    }
    if (url.pathname === '/rest/v1/admin_login_credentials' && init.method === 'GET') {
      return Response.json([{ bootstrap_reset_used: bootstrapActive }]);
    }
    if (url.pathname === '/rest/v1/admin_login_credentials' && init.method === 'PATCH') {
      bootstrapActive = body.bootstrap_reset_used === true;
      return new Response(null, { status: 204 });
    }
    throw new Error('Unexpected Admin credential request: ' + url.pathname);
  };
  const source = fs.readFileSync('lib/walletAdminSession.ts', 'utf8');
  const code = stripTypeScriptTypes(source.replace(/^import .*;\n/gm, '').replace(/^export /gm, ''))
    + String.fromCharCode(10) + 'Object.assign(module.exports, { WALLET_ADMIN_COOKIE, SESSION_SECONDS, adminPasswordMatches, setAdminPassword, issueWalletAdminSession, authorizedWalletAdmin, walletAdminCookieOptions });';
  const module = { exports: {} };
  const sandbox = {
    module, exports: module.exports, Buffer, URL, URLSearchParams,
    AbortSignal, Response, Date, JSON, fetch,
    process: { env },
    createHmac: crypto.createHmac,
    randomBytes: crypto.randomBytes,
    timingSafeEqual: crypto.timingSafeEqual,
  };
  vm.runInNewContext(code, sandbox, { filename: 'lib/walletAdminSession.ts' });
  return { session: module.exports, env };
}

test('production Admin password is verified by restricted Supabase RPC', async () => {
  const { session } = loadAdminSession();
  assert.equal(await session.adminPasswordMatches('junaid00'), true);
  assert.equal(await session.adminPasswordMatches('not-correct'), false);
  assert.equal(await session.adminPasswordMatches(''), false);
  const source = fs.readFileSync('lib/walletAdminSession.ts', 'utf8');
  assert.ok(source.includes("adminCredentialRpc('verify_admin_password'"));
  assert.ok(!source.includes('scryptSync'));
  assert.ok(!source.includes('FIREBASE_SERVICE_ACCOUNT_KEY'));
});

test('Admin password change is stored in Supabase and enforces 12–72 characters', async () => {
  const { session } = loadAdminSession();
  await session.setAdminPassword('new-independent-very-strong-password');
  assert.equal(await session.adminPasswordMatches('new-independent-very-strong-password'), true);
  assert.equal(await session.adminPasswordMatches('junaid00'), false);
  await assert.rejects(() => session.setAdminPassword('short'), /12–72/);
});

test('signed remembered session uses a purpose-specific server secret and rejects forgery/expiry', () => {
  const { session, env } = loadAdminSession();
  const now = 1791962000;
  const token = session.issueWalletAdminSession(now);
  const req = value => ({ headers: { get: name => name === 'cookie' ? 'primehub_wallet_admin_session=' + value : '' } });
  assert.equal(session.authorizedWalletAdmin(req(token), now + 100), true);
  assert.equal(session.authorizedWalletAdmin(req(token), now + 365 * 86400), true);
  assert.equal(session.authorizedWalletAdmin(req(token), now + session.SESSION_SECONDS), false);
  assert.equal(session.authorizedWalletAdmin(req(token + 'x'), now + 100), false);
  env.SALAR_KEYS_ENCRYPTION_KEY = 'r'.repeat(64);
  assert.equal(session.authorizedWalletAdmin(req(token), now + 100), false);
});

test('Admin Settings changes the same Admin login and keeps origin/session guards', () => {
  const settings = fs.readFileSync('components/admin/settings/useSiteSettings.ts', 'utf8');
  const route = fs.readFileSync('app/api/admin/change-password/route.ts', 'utf8');
  const login = fs.readFileSync('app/api/admin/login/route.ts', 'utf8');
  const session = fs.readFileSync('app/api/admin/session/route.ts', 'utf8');
  assert.ok(settings.includes("fetch('/api/admin/change-password'"));
  assert.ok(route.includes('authorizedWalletAdmin(request)'));
  assert.ok(route.includes("request.headers.get('origin')"));
  assert.ok(route.includes('setAdminPassword(newPassword)'));
  assert.ok(login.includes('await adminPasswordMatches(password)'));
  assert.ok(session.includes('authorizedWalletAdmin(request)'));
});

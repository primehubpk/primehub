import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { stripTypeScriptTypes } from 'node:module';
import crypto from 'node:crypto';

function loadAdminSession() {
  let credential = null;
  const env = {
    SALAR_KEYS_ENCRYPTION_KEY: 'k'.repeat(64),
    ADMIN_BOOTSTRAP_PASSWORD: 'test-only-bootstrap-credential',
    NODE_ENV: 'production',
  };
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() { return credential ? { ...credential } : null; },
            async run() {
              if (sql.startsWith('INSERT OR IGNORE INTO admin_credentials')) {
                if (!credential) {
                  credential = {
                    id: 1,
                    password_hash: values[0],
                    password_salt: values[1],
                    password_iterations: values[2],
                  };
                }
              } else if (sql.startsWith('INSERT INTO admin_credentials')) {
                credential = {
                  id: 1,
                  password_hash: values[0],
                  password_salt: values[1],
                  password_iterations: values[2],
                };
              }
              return { success: true };
            },
          };
        },
        async first() { return credential ? { ...credential } : null; },
      };
    },
  };
  const source = fs.readFileSync('lib/walletAdminSession.ts', 'utf8');
  const code = stripTypeScriptTypes(source
    .replace(/^import .*;\n/gm, '')
    .replace(/^export /gm, ''))
    + String.fromCharCode(10)
    + 'Object.assign(module.exports, { WALLET_ADMIN_COOKIE, SESSION_SECONDS, adminPasswordMatches, setAdminPassword, issueWalletAdminSession, authorizedWalletAdmin, walletAdminCookieOptions });';
  const module = { exports: {} };
  const sandbox = {
    module, exports: module.exports, Buffer, URL, URLSearchParams, Response, Date, JSON,
    process: { env }, crypto: crypto.webcrypto, TextEncoder,
    createHmac: crypto.createHmac, randomBytes: crypto.randomBytes, timingSafeEqual: crypto.timingSafeEqual,
    getCloudflareContext: async () => ({ env: { ADMIN_AUTH_DB: db } }),
  };
  vm.runInNewContext(code, sandbox, { filename: 'lib/walletAdminSession.ts' });
  return { session: module.exports, env, getCredential: () => credential };
}

test('first successful bootstrap login persists the same password in D1', async () => {
  const { session, env, getCredential } = loadAdminSession();
  assert.equal(getCredential(), null);
  assert.equal(await session.adminPasswordMatches('test-only-bootstrap-credential'), true);
  const credential = getCredential();
  assert.ok(credential);
  assert.equal(credential.password_iterations, 310000);
  assert.notEqual(credential.password_hash, 'test-only-bootstrap-credential');
  assert.notEqual(credential.password_salt, '');

  // The Worker bootstrap secret is no longer needed after the one-time migration.
  env.ADMIN_BOOTSTRAP_PASSWORD = '';
  assert.equal(await session.adminPasswordMatches('test-only-bootstrap-credential'), true);
  assert.equal(await session.adminPasswordMatches('not-correct'), false);
  assert.equal(await session.adminPasswordMatches(''), false);
  await session.setAdminPassword('new-independent-very-strong-password');
  assert.equal(await session.adminPasswordMatches('new-independent-very-strong-password'), true);
  assert.equal(await session.adminPasswordMatches('test-only-bootstrap-credential'), false);
  await assert.rejects(() => session.setAdminPassword('short'), /12–72/);
  const source = fs.readFileSync('lib/walletAdminSession.ts', 'utf8');
  assert.ok(!source.includes('SUPABASE_URL'));
  assert.ok(!source.includes('SUPABASE_SERVICE_ROLE_KEY'));
  assert.ok(!source.includes('adminCredentialRpc'));
});

test('stored credential uses salted PBKDF2 and refuses malformed parameters', async () => {
  const { session, getCredential } = loadAdminSession();
  await session.setAdminPassword('new-independent-very-strong-password');
  const credential = getCredential();
  assert.equal(credential.password_iterations, 310000);
  assert.notEqual(credential.password_hash, 'new-independent-very-strong-password');
  assert.notEqual(credential.password_salt, '');
  credential.password_iterations = 1;
  assert.equal(await session.adminPasswordMatches('new-independent-very-strong-password'), false);
});

test('signed remembered session uses a purpose-specific non-Supabase secret and rejects forgery/expiry', () => {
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

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import crypto from 'node:crypto';

function loadAdminSession(sharedProcess) {
  let document = null;
  const store = {
    collection: name => {
      assert.equal(name, 'admin_login_credentials');
      return { doc: id => {
        assert.equal(id, 'primary');
        return {
          get: async () => ({ exists: document !== null, data: () => document }),
          set: async v => { document = v; },
        };
      }};
    },
  };
  const source = fs.readFileSync('lib/walletAdminSession.ts', 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  }}).outputText;
  const module = { exports: {} };
  const processForSession = sharedProcess || { env: {
    FIREBASE_SERVICE_ACCOUNT_KEY: JSON.stringify({ private_key: '-----BEGIN PRIVATE KEY-----\\nexisting-firebase-service-account-test\\n-----END PRIVATE KEY-----' }),
    NODE_ENV: 'production',
  }};
  const sandbox = {
    module, exports: module.exports, Buffer,
    process: processForSession,
    require: name => {
      if (name === 'server-only') return {};
      if (name === 'node:crypto') return crypto;
      if (name === '@/lib/firebaseAdmin') return { getAdminDb: () => {
        if (!sandbox.process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
          throw new Error('Firebase server credentials are unavailable.');
        }
        return store;
      }};
      throw new Error('Unexpected import: ' + name);
    },
  };
  vm.runInNewContext(js, sandbox, { filename: 'lib/walletAdminSession.ts' });
  return { session: module.exports, sandbox, credential: () => document, process: processForSession };
}

function loadAdminLoginRoute(session, sandbox) {
  const source = fs.readFileSync('app/api/admin/login/route.ts', 'utf8');
  const js = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  }}).outputText;
  class MockNextResponse extends Response {
    constructor(body, init) {
      super(body, init);
      this.cookieWrites = [];
      this.cookies = { set: (...args) => this.cookieWrites.push(args) };
    }
    static json(body, init = {}) {
      return new MockNextResponse(JSON.stringify(body), {
        ...init,
        headers: { 'content-type': 'application/json', ...(init.headers || {}) },
      });
    }
  }
  const module = { exports: {} };
  const routeSandbox = {
    module, exports: module.exports, process: sandbox.process, Response,
    require: name => {
      if (name === 'next/server') return { NextResponse: MockNextResponse };
      if (name === '@/lib/walletAdminSession') return session;
      throw new Error('Unexpected import: ' + name);
    },
  };
  vm.runInNewContext(js, routeSandbox, { filename: 'app/api/admin/login/route.ts' });
  return module.exports;
}

test('Local Admin login API accepts the original password and sets signed cookies without Firebase', async () => {
  const { session, sandbox } = loadAdminSession();
  sandbox.process.env.FIREBASE_SERVICE_ACCOUNT_KEY = '';
  sandbox.process.env.NODE_ENV = 'development';
  const { POST } = loadAdminLoginRoute(session, sandbox);
  const request = new Request('http://localhost/api/admin/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: ['junaid', '00'].join('') }),
  });
  const response = await POST(request);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.success, true);
  assert.equal(data.authenticated, true);
  assert.deepEqual(response.cookieWrites.map(item => item[0]), [
    session.WALLET_ADMIN_COOKIE, 'primehub_admin_auth',
  ]);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('Local preview verifies the original password and signs an Admin session without Firebase credentials', async () => {
  const { session, sandbox } = loadAdminSession();
  sandbox.process.env.FIREBASE_SERVICE_ACCOUNT_KEY = '';
  sandbox.process.env.NODE_ENV = 'development';
  const password = ['junaid', '00'].join('');
  assert.equal(await session.adminPasswordMatches(password), true);
  assert.equal(await session.adminPasswordMatches('not-correct'), false);

  const now = 1791962000;
  const token = session.issueWalletAdminSession(now);
  const request = { headers: { get: name =>
    name === 'cookie' ? session.WALLET_ADMIN_COOKIE + '=' + token : '' } };
  assert.equal(session.authorizedWalletAdmin(request, now + 30), true);

  sandbox.process.env.NODE_ENV = 'production';
  assert.equal(await session.adminPasswordMatches(password), false);
  assert.equal(session.authorizedWalletAdmin(request, now + 30), false);
});

test('Original Admin Panel password works without Vercel admin password settings', async () => {
  const { session } = loadAdminSession();
  assert.equal(await session.adminPasswordMatches('junaid00'), true);
  assert.equal(await session.adminPasswordMatches('not-correct'), false);
  await session.setAdminPassword('new-independent-very-strong-password');
  assert.equal(await session.adminPasswordMatches('junaid00'), false);
  assert.equal(await session.adminPasswordMatches('new-independent-very-strong-password'), true);
});

test('Password change stores only salted scrypt hash, not cleartext', async () => {
  const { session, credential } = loadAdminSession();
  await session.setAdminPassword('a-long-unique-password-2026');
  const item = credential();
  assert.equal(item.algorithm, 'scrypt-v1');
  assert.ok(/^[0-9a-f]{32}$/.test(item.salt));
  assert.ok(/^[0-9a-f]{128}$/.test(item.hash));
  assert.ok(!JSON.stringify(item).includes('a-long-unique-password-2026'));
  assert.throws(() => session.adminPasswordRecord('short'), /12/);
});

test('Signed cookie uses independent secret and rejects forgeries, expiry', () => {
  const { session, sandbox } = loadAdminSession();
  const now = 1791962000;
  const token = session.issueWalletAdminSession(now);
  const req = value => ({ headers: { get: name => name === 'cookie' ?
    'primehub_wallet_admin_session=' + value : '' } });
  assert.equal(session.authorizedWalletAdmin(req(token), now + 100), true);
  assert.equal(session.authorizedWalletAdmin(req(token), now + 14400), true, 'four hours must not expire a remembered device');
  assert.equal(session.authorizedWalletAdmin(req(token), now + 365 * 86400), true, 'a remembered device remains signed in');
  assert.equal(session.authorizedWalletAdmin(req(token), now + session.SESSION_SECONDS), false, 'bounded signed cookie eventually expires');
  assert.equal(session.walletAdminCookieOptions().maxAge, session.SESSION_SECONDS);
  assert.equal(session.authorizedWalletAdmin(req(token + 'x'), now + 100), false);
  assert.equal(session.authorizedWalletAdmin(req('guessable'), now + 100), false);
  sandbox.process.env.FIREBASE_SERVICE_ACCOUNT_KEY = JSON.stringify({ private_key: '-----BEGIN PRIVATE KEY-----\\nrotated-firebase-test-key\\n-----END PRIVATE KEY-----' });
  assert.equal(session.authorizedWalletAdmin(req(token), now + 100), false);
});

test('Admin Settings form updates admin login, never unrelated Firebase Auth', () => {
  const settings = fs.readFileSync('components/admin/settings/useSiteSettings.ts', 'utf8');
  const route = fs.readFileSync('app/api/admin/change-password/route.ts', 'utf8');
  const login = fs.readFileSync('app/api/admin/login/route.ts', 'utf8');
  const session = fs.readFileSync('app/api/admin/session/route.ts', 'utf8');
  assert.ok(settings.includes("fetch('/api/admin/change-password'"));
  assert.ok(!settings.includes('updatePassword(user, newPassword)'));
  assert.ok(!settings.includes('reauthenticateWithCredential'));
  assert.ok(route.includes('authorizedWalletAdmin(request)'));
  assert.ok(route.includes("request.headers.get('origin')"));
  assert.ok(route.includes('setAdminPassword(newPassword)'));
  assert.ok(route.includes("maxAge: 0"));
  assert.ok(login.includes('await adminPasswordMatches(password)'));
  assert.ok(session.includes('authorizedWalletAdmin(request)'));
  const source = fs.readFileSync('lib/walletAdminSession.ts', 'utf8');
  assert.ok(!source.includes('process.env.ADMIN_PASSWORD'));
  assert.ok(!source.includes('process.env.ADMIN_SESSION_SECRET'));
  assert.ok(!source.includes("const ADMIN_PASSWORD = "));
  assert.ok(!source.includes("= 'junaid00'"));
});

test('Remembered device only shows password for a verified missing session, not a transient error', () => {
  const guard = fs.readFileSync('components/AdminAuthGuard.tsx', 'utf8');
  const session = fs.readFileSync('app/api/admin/session/route.ts', 'utf8');
  assert.match(guard, /if \(!response\.ok\) throw new Error/);
  assert.match(guard, /typeof data\?\.authenticated !== 'boolean'/);
  assert.match(guard, /attempt < 2 && active/);
  assert.match(guard, /setSessionUnavailable\(true\)/);
  assert.match(guard, /Retry saved login/);
  assert.match(guard, /window\.localStorage\.getItem\(ADMIN_HINT_KEY\) === '1'/);
  assert.match(guard, /setAuthenticated\(data\.authenticated\)/);
  assert.match(guard, /window\.localStorage\.removeItem\(ADMIN_HINT_KEY\)/);
  assert.match(session, /authorizedWalletAdmin\(request\)/);
  assert.match(session, /issueWalletAdminSession\(\)/);
  assert.match(session, /response\.cookies\.set\(WALLET_ADMIN_COOKIE, '',/);
  assert.match(session, /'Cache-Control', 'no-store'/);
});

test('Professional Admin logout revokes the same signed cookie as the main Admin', () => {
  const pro = fs.readFileSync('app/admin/pro/page.tsx', 'utf8');
  assert.match(pro, /fetch\('\/api\/admin\/session'/);
  assert.match(pro, /method: 'DELETE'/);
  assert.match(pro, /credentials: 'same-origin'/);
  assert.match(pro, /window\.localStorage\.removeItem\('primehub-admin-session-hint-v1'\)/);
  assert.match(pro, /onLogout=\{\(\) => void logout\(\)\}/);
  assert.ok(!pro.includes('onLogout={() => signOut(auth)}'));
});

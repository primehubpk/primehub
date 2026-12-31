import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_COOKIE, isAdmin, newSession, sameOrigin, sessionIsValid } from '@/lib/adminSession';
import { refuseBot } from '@/lib/botAuth';
import { buildPayload, productRow, type Payload, type ProductForm } from '@/lib/products';

process.env.ADMIN_SESSION_SECRET = 'only-for-this-test-only-for-this-test';
const form: ProductForm = { title: 'Nayi choori', category: 'Glass bangles', price: 395, oldPrice: 0, stock: 12, description: '', photos: [{ url: 'https://images.primehubmall.com/products/n.webp', width: 800, height: 1000 }], sizes: ['2.4', '2.6'], hidden: false };

test('only a session signed by this site opens the admin', () => {
  const now = 1_800_000_000;
  const session = newSession(now);
  assert.equal(sessionIsValid(session, now + 60), true);
  assert.equal(sessionIsValid(session.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A')), now + 60), false);
  assert.equal(sessionIsValid(session, now + 60 * 60 * 24 * 401), false);
  for (const bad of [undefined, '', 'true', 'a.b.c', '1']) assert.equal(sessionIsValid(bad, now), false);
  assert.equal(isAdmin(new Request('https://shop.test', { headers: { cookie: `${ADMIN_COOKIE}=1` } })), false);
});

test('changes are taken only from the shop itself', () => {
  const from = (origin?: string) => sameOrigin(new Request('https://shop.test/api', { headers: { host: 'shop.test', ...(origin ? { origin } : {}) } }));
  assert.equal(from('https://shop.test'), true);
  assert.equal(from('https://evil.test'), false);
  assert.equal(from(), false);
});

test('the upload bot needs its key', () => {
  const ask = (key?: string) => refuseBot(new Request('https://shop.test', { headers: key ? { 'x-api-key': key } : {} }));
  delete process.env.PRIMEHUB_API_KEY;
  assert.equal(ask('')?.status, 401);
  process.env.PRIMEHUB_API_KEY = 'test-key';
  assert.equal(ask('wrong')?.status, 401);
  assert.equal(ask('test-key'), null);
});

test('a new product gets one row with its own id for every size', () => {
  const payload = buildPayload(form);
  assert.equal(payload.variantMatrix.length, 2);
  assert.equal(new Set(payload.variantMatrix.map((item: { id: string }) => item.id)).size, 2);
  assert.deepEqual(payload.photoSizes['https://images.primehubmall.com/products/n.webp'], [800, 1000]);
  assert.equal(productRow('x', payload).original_price, 395);
});

test('editing keeps what the form does not show and drops only the size taken off', () => {
  const before: Payload = { ...buildPayload(form), videoUrl: 'keep-me', bogoOffer: { on: true } };
  const after = buildPayload({ ...form, price: 420, sizes: ['2.6', '2.8'] }, before);
  assert.equal(after.videoUrl, 'keep-me');
  assert.equal('bogoOffer' in after, false);
  assert.equal(after.slug, before.slug);
  assert.deepEqual(after.variantMatrix.map((item: { size: string }) => item.size.slice(0, 3)).sort(), ['2.6', '2.8']);
  assert.ok(after.variantMatrix.every((item: { price: number }) => item.price === 420));
});

test('a form with something missing says what', () => {
  assert.throws(() => buildPayload({ ...form, title: '' }), /Naam/);
  assert.throws(() => buildPayload({ ...form, category: '' }), /Category/);
  assert.throws(() => buildPayload({ ...form, price: 0 }), /Qeemat/);
  assert.throws(() => buildPayload({ ...form, photos: [] }), /photo/);
});

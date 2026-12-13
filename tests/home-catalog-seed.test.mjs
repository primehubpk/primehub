import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import * as ts from 'typescript';

const source = (await readFile(new URL('../lib/homeCatalogSeed.ts', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export function buildHomeCatalogSeed', 'function buildHomeCatalogSeed');
const compiled = ts.transpileModule(source + '\nglobalThis.buildHomeCatalogSeed = buildHomeCatalogSeed;', {
  compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 },
}).outputText;
const sandbox = {

  isBogoProduct: product => product?.bogoOffer?.enabled === true && product.bogoOffer.unitsPerOffer === 2,
  isDedicatedDealProduct: product => product?.bogoOffer?.enabled === true || Number(product?.megaDealPrice) > 0,
  resolveGlassOffers: raw => ({
    enabled: raw?.enabled !== false,
    items: Array.isArray(raw?.items) ? raw.items : [],
  }),
  getEffectivePrice: product => Number(product.price || 0),
  matchesSaleMelaBucket: (price, amount) =>
    amount === 99 ? price >= 1 && price < 299 :
    amount === 299 ? price >= 299 && price < 999 :
    amount === 999 ? price >= 999 : false,
  productMatchesCategory: (category, product) =>
    product.category === category && !(
      product?.bogoOffer?.enabled === true || Number(product?.megaDealPrice) > 0
    ),
  isWholesaleProduct: product => product.isWholesale === true || product.category === 'Wholesale',
};
runInNewContext(compiled, sandbox);
const buildHomeCatalogSeed = sandbox.buildHomeCatalogSeed;

function product(id, category, price, extra = {}) {
  return {
    id,
    title: id,
    category,
    price,
    normalPrice: price,
    createdAt: new Date(Date.UTC(2026, 0, 1) + Number(id.match(/\d+/)?.[0] || 0) * 1000).toISOString(),
    ...extra,
  };
}

test('home seed keeps category first tranches, Sale Mela buckets and curated offers', () => {
  const products = [];
  for (let i = 0; i < 30; i++) products.push(product('bangle-' + i, 'Bangles', 120 + i));
  for (let i = 0; i < 30; i++) products.push(product('kids-' + i, 'Kids Bangles', 320 + i));
  for (let i = 0; i < 30; i++) products.push(product('premium-' + i, 'Jewellery', 1100 + i));
  for (let i = 0; i < 30; i++) products.push(product('wholesale-' + i, 'Wholesale', 1500 + i, { isWholesale: true }));
  for (let i = 0; i < 300; i++) products.push(product('filler-' + i, 'Other', 5000 + i));
  products.push(product('glass-special', 'Glass Bangles', 1200));
  products.push(product('bogo-special', 'Bangles', 450, {
    bogoOffer: { enabled: true, unitsPerOffer: 2 },
  }));

  const categories = [
    { id: 'c1', title: 'Bangles', sortOrder: 1 },
    { id: 'c2', title: 'Kids Bangles', sortOrder: 2 },
  ];
  const settings = {
    glassDealShowcase: {
      enabled: true,
      collectionVersion: 2,
      items: [{ productId: 'glass-special' }],
    },
  };

  const seed = buildHomeCatalogSeed(products, categories, settings);
  const ids = new Set(seed.map((item) => item.id));

  assert.equal(seed.length < products.length, true);
  assert.equal(ids.size, seed.length);
  assert.equal(seed.filter((item) => item.category === 'Bangles').length >= 4, true);
  assert.equal(seed.filter((item) => item.category === 'Kids Bangles').length >= 4, true);
  assert.equal(seed.filter((item) => item.category === 'Wholesale').length >= 12, true);
  assert.equal(seed.filter((item) => item.category === 'Bangles' && item.price < 299).length >= 12, true);
  assert.equal(seed.filter((item) => item.category === 'Kids Bangles' && item.price >= 299 && item.price < 999).length >= 12, true);
  assert.equal(ids.has('glass-special'), true);
  assert.equal(ids.has('bogo-special'), true);
});

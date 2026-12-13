import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';

const source = await readFile(new URL('../components/RecentlyViewed.tsx', import.meta.url), 'utf8');

test('direct product pages never fetch and render the entire catalog for recommendations', () => {
  assert.doesNotMatch(source, /fetchPublicStorefront\(['"]catalog['"]\)/);
  assert.doesNotMatch(source, /readCachedCatalog|readCachedProducts|cacheCatalogForNavigation/);
  assert.match(source, /loadProductsForNavigation<Product>\(requestedIds\)/);
  assert.ok(source.includes('slice(0, 12)'));
  assert.match(source, /\.slice\(0, 12\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = (path) => fs.readFileSync(path, 'utf8');

const provider = read('components/home/HomeProductEditProvider.tsx');
const home = read('components/HomePageClient.tsx');
const homeCards = read('components/home/HomeCollections.tsx');
const offerCards = read('components/home/GlassOfferCard.tsx');
const bogoCards = read('components/home/BogoDeals.tsx');
const productForm = read('components/admin/products/ProductForm.tsx');
const productManager = read('components/admin/ProductsManager.tsx');
const manager = read('components/admin/products/useProductsManager.ts');
const api = read('app/api/admin/firestore/route.ts');

test('Product search safely handles legacy records with missing titles or categories', () => {
  assert.match(manager, /const normalizedQuery = String\(query \?\? ''\)\.toLowerCase\(\)/);
  assert.match(manager, /if \(!product \|\| typeof product !== 'object'\) return false/);
  assert.match(manager, /String\(product\.title \?\? product\.name \?\? ''\)\.toLowerCase\(\)/);
  assert.match(manager, /String\(product\.category \?\? ''\)\.toLowerCase\(\)/);
});

test('Homepage editor is visible only after the signed Admin session is verified', () => {
  assert.match(provider, /fetch\('\/api\/admin\/session'.*cache: 'no-store'/s);
  assert.match(provider, /result\?\.authenticated === true/);
  assert.match(provider, /if \(!editor\?\.enabled \|\| clone\) return null/);
  assert.match(home, /<HomeProductEditProvider>/);
});

test('Homepage product cards show one edit control and suppress loop clones', () => {
  assert.match(homeCards, /<HomeProductEditButton product=\{product\} \/>/);
  assert.match(offerCards, /<HomeProductEditButton product=\{product\} clone=\{clone\} \/>/);
  assert.match(bogoCards, /<HomeProductEditButton product=\{product\} clone=\{clone\} \/>/);
});

test('Homepage dialog reuses the exact existing Admin ProductForm and manager', () => {
  assert.match(provider, /import ProductForm from '@\/components\/admin\/products\/ProductForm'/);
  assert.match(provider, /useProductsManager\(\)/);
  assert.match(provider, /<ProductForm/);
  assert.match(provider, /startEdit\(product as unknown as Product, \{ scroll: false \}\)/);
  assert.match(productManager, /<ProductForm form=\{manager\.form\}/);
});

test('Category is the existing Admin categories dropdown, not a free-text category field', () => {
  assert.match(productForm, /<select value=\{form\.category\} onChange=\{e=>onChange\('category',e\.target\.value\)\}/);
  assert.match(productForm, /categories\.map\(category=><option key=\{category\.id\} value=\{category\.id\}>\{category\.title\}<\/option>\)/);
  assert.match(provider, /categories=\{manager\.categories\}/);
});

test('Existing Admin color, size and variant matrix editor is reused', () => {
  assert.match(productForm, /<ProductVariants form=\{form\}/);
  assert.match(provider, /colors=\{manager\.colors\}/);
  assert.match(provider, /sizes=\{manager\.sizes\}/);
  assert.match(provider, /variantRows=\{manager\.variantRows\}/);
  assert.match(manager, /variantMatrix/);
  assert.match(manager, /variantOptions/);
});

test('Variant edits preserve existing IDs, images, stock and active/hidden state', () => {
  assert.match(manager, /id: row\.id \|\| makeId\(\)/);
  assert.match(manager, /stock: String\(row\.stock \?\? legacyStock \?\? 30\)/);
  assert.match(manager, /active: row\.active !== false && row\.hidden !== true/);
  assert.match(manager, /hidden: row\.active === false \|\| row\.hidden === true/);
  assert.match(manager, /const variantMatrix = variantRows\.map/);
});

test('Save uses existing Admin product update and dual-write route', () => {
  assert.match(manager, /if \(editing\) await updateAdminDocument\('products', editing\.id, payload\)/);
  assert.match(api, /if \(!isAuthorized\(request\)\).*401/s);
  assert.match(api, /await supabasePrimaryUpsert/);
  assert.match(api, /doc\(id\)\.set\(data, \{ merge: false \}\)/);
});

test('Image clones do not expose duplicate edit buttons', () => {
  assert.match(provider, /if \(!editor\?\.enabled \|\| clone\) return null/);
});

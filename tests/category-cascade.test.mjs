import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

function loadCategoryCascade() {
  const source = fs.readFileSync('lib/categoryCascade.ts', 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(js, { module, exports: module.exports, URL, Set, WeakSet, Object, Array, String, Number }, {
    filename: 'lib/categoryCascade.ts',
  });
  return module.exports;
}

const { productBelongsToCategory, collectCategoryImageRefs, buildCategoryCascadePlan } = loadCategoryCascade();

const category = { id: 'cat-metal', data: { title: 'Metal Bangles', slug: 'metal-bangles', iconUrl: 'https://images.primehubmall.com/categories/metal.webp' } };
const categories = [
  category,
  { id: 'cat-other', data: { title: 'Other', slug: 'other' } },
];

test('category matching uses exact IDs/titles and only unique slugs', () => {
  assert.equal(productBelongsToCategory({ categoryId: 'cat-metal' }, category, categories), true);
  assert.equal(productBelongsToCategory({ category: 'Metal Bangles' }, category, categories), true);
  assert.equal(productBelongsToCategory({ category: 'metal-bangles' }, category, categories), true);
  assert.equal(productBelongsToCategory({ category: 'Other' }, category, categories), false);

  const duplicated = [
    { id: 'one', data: { title: 'Plastic', slug: 'p' } },
    { id: 'two', data: { title: 'Paper', slug: 'p' } },
  ];
  assert.equal(productBelongsToCategory({ category: 'p' }, duplicated[0], duplicated), false);
});

test('image extraction finds product, variant, category and ImgBB image references', () => {
  const refs = collectCategoryImageRefs({
    iconUrl: 'https://images.primehubmall.com/categories/icon.webp',
    images: ['https://pub-157b90419bf04016bdea666e4cbce181.r2.dev/products/main.webp'],
    variantMatrix: [{ imageUrl: 'https://i.ibb.co/abc/variant.jpg' }],
  });
  assert.deepEqual(Array.from(refs).sort(), [
    'external:https://i.ibb.co/abc/variant.jpg',
    'r2:categories/icon.webp',
    'r2:products/main.webp',
  ]);
});

test('cascade plan deletes only unshared R2 images and identifies removable media assets', () => {
  const products = [
    { id: 'p1', data: { title: 'Target', categoryId: 'cat-metal', images: ['https://images.primehubmall.com/products/target.webp', 'https://images.primehubmall.com/products/shared.webp'] } },
    { id: 'p2', data: { title: 'Other', category: 'Other', imageUrl: 'https://images.primehubmall.com/products/shared.webp' } },
  ];
  const mediaAssets = [
    { id: 'asset-target', data: { url: 'https://images.primehubmall.com/products/target.webp' } },
    { id: 'asset-shared', data: { url: 'https://images.primehubmall.com/products/shared.webp' } },
  ];
  const plan = buildCategoryCascadePlan({
    category,
    categories,
    products,
    mediaAssets,
    referenceDocuments: [],
  });
  assert.deepEqual(plan.productIds, ['p1']);
  assert.deepEqual(plan.r2Keys.sort(), ['categories/metal.webp', 'products/target.webp']);
  assert.deepEqual(plan.mediaAssetIds, ['asset-target']);
  assert.equal(plan.sharedImageCount, 1);
  assert.equal(plan.externalImageCount, 0);
});

test('reward/settings product links block category cascade deletion', () => {
  const plan = buildCategoryCascadePlan({
    category,
    categories,
    products: [{ id: 'p1', data: { title: 'Target', category: 'cat-metal', imageUrl: 'https://images.primehubmall.com/products/target.webp' } }],
    mediaAssets: [],
    referenceDocuments: [
      { id: 'wheel', collection: 'settings', data: { spinWheelSlots: [{ type: 'product', productId: 'p1' }] } },
    ],
  });
  assert.equal(plan.blockedProductReferences.length, 1);
  assert.equal(plan.blockedProductReferences[0].productId, 'p1');
});

test('legacy category aliases match only when no other category owns that alias', () => {
  const kids = { id: 'kids-metal', data: { title: 'Kids Metal Bangles', slug: 'kids-metal-bangles' } };
  const aliasMap = { 'kids-metal-bangles': ['kids-bangles', 'kids bangles'] };
  assert.equal(productBelongsToCategory({ category: 'Kids Bangles' }, kids, [kids], aliasMap), true);

  const separateKids = { id: 'kids-bangles', data: { title: 'Kids Bangles', slug: 'kids-bangles' } };
  assert.equal(productBelongsToCategory({ category: 'Kids Bangles' }, kids, [kids, separateKids], aliasMap), false);
});

test('media-library assets referenced by rewards keep their underlying R2 image', () => {
  const url = 'https://images.primehubmall.com/products/reward-image.webp';
  const plan = buildCategoryCascadePlan({
    category: { id: 'reward-cat', data: { title: 'Reward Category' } },
    categories: [{ id: 'reward-cat', data: { title: 'Reward Category' } }],
    products: [{ id: 'p1', data: { category: 'Reward Category', imageUrl: url } }],
    mediaAssets: [{ id: 'asset-reward', data: { url } }],
    referenceDocuments: [
      { id: 'gift', collection: 'reward_gifts', data: { mediaAssetId: 'asset-reward' } },
    ],
  });
  assert.deepEqual(plan.r2Keys, []);
  assert.deepEqual(plan.mediaAssetIds, []);
  assert.equal(plan.sharedImageCount, 1);
});

test('unshared ImgBB URLs are detached but never treated as deletable R2 objects', () => {
  const plan = buildCategoryCascadePlan({
    category: { id: 'imgbb', data: { title: 'Legacy', imageUrl: 'https://i.ibb.co/abc/category.png' } },
    categories: [{ id: 'imgbb', data: { title: 'Legacy' } }],
    products: [{ id: 'p', data: { category: 'Legacy', imageUrl: 'https://i.ibb.co/abc/product.png' } }],
    mediaAssets: [],
    referenceDocuments: [],
  });
  assert.equal(plan.externalImageCount, 2);
  assert.deepEqual(plan.r2Keys, []);
});

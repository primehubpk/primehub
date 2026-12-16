export type CategoryCascadeDocument = { id: string; data: Record<string, any> };
export type CategoryCascadeInput = {
  category: CategoryCascadeDocument;
  categories: CategoryCascadeDocument[];
  products: CategoryCascadeDocument[];
  mediaAssets: CategoryCascadeDocument[];
  referenceDocuments: Array<CategoryCascadeDocument & { collection: string }>;
  categoryAliases?: Record<string, string[]>;
};

function normalized(value: unknown) {
  return String(value ?? '').trim().toLowerCase();
}

function slug(value: unknown) {
  return normalized(value).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function categoryValueStrings(value: unknown): string[] {
  if (typeof value === 'string' || typeof value === 'number') return [String(value)];
  if (!value || typeof value !== 'object') return [];
  const record = value as Record<string, unknown>;
  return ['id', 'categoryId', 'category_id', 'title', 'name', 'slug']
    .flatMap(key => categoryValueStrings(record[key]));
}

export function productBelongsToCategory(
  product: Record<string, any>,
  category: CategoryCascadeDocument,
  categories: CategoryCascadeDocument[],
  categoryAliases: Record<string, string[]> = {},
) {
  const title = category.data.title || category.data.name || '';
  const identities = new Set([category.id, title, category.data.name].map(normalized).filter(Boolean));
  const candidateSlugs = [category.id, category.data.slug, title, category.data.name].map(slug).filter(Boolean);
  const uniqueSlugs = new Set(candidateSlugs.filter(candidate => {
    const owners = categories.filter(item => [item.id, item.data.slug, item.data.title, item.data.name].some(value => slug(value) === candidate));
    return owners.length === 1 && owners[0].id === category.id;
  }));
  const aliasCandidates = Array.from(new Set(candidateSlugs.flatMap(key => categoryAliases[key] || [])));
  const safeAliases = aliasCandidates.filter(alias => {
    const aliasNorm = normalized(alias);
    const aliasSlug = slug(alias);
    return !categories.some(item => item.id !== category.id && [item.id, item.data.slug, item.data.title, item.data.name].some(value => normalized(value) === aliasNorm || slug(value) === aliasSlug));
  });
  const aliasIdentities = new Set(safeAliases.map(normalized));
  const aliasSlugs = new Set(safeAliases.map(slug));
  const values = [
    product.category,
    product.categoryId,
    product.category_id,
    product.categoryName,
    product.category_name,
    product.categorySlug,
    product.category_slug,
  ].flatMap(categoryValueStrings);
  return values.some(value => {
    const valueSlug = slug(value);
    return identities.has(normalized(value)) || uniqueSlugs.has(valueSlug) || aliasIdentities.has(normalized(value)) || aliasSlugs.has(valueSlug);
  });
}

function imageRef(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  let url: URL;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const host = url.hostname.toLowerCase();
  const pathname = url.pathname;
  if (host === 'images.primehubmall.com' || /^pub-[a-z0-9]+\.r2\.dev$/.test(host)) {
    let key = '';
    try { key = decodeURIComponent(pathname.slice(1)); } catch { return null; }
    if (!key || key.split('/').some(part => part === '..' || part === '.')) return null;
    return `r2:${key}`;
  }
  if (host === 'i.ibb.co') return `external:${url.origin.toLowerCase()}${pathname}`;
  return null;
}

export function collectCategoryImageRefs(value: unknown): Set<string> {
  const refs = new Set<string>();
  const seen = new WeakSet<object>();
  const visit = (item: unknown) => {
    if (typeof item === 'string') {
      const ref = imageRef(item);
      if (ref) refs.add(ref);
      return;
    }
    if (!item || typeof item !== 'object') return;
    if (seen.has(item as object)) return;
    seen.add(item as object);
    if (Array.isArray(item)) item.forEach(visit);
    else Object.values(item as Record<string, unknown>).forEach(visit);
  };
  visit(value);
  return refs;
}

function referencedProductIds(value: unknown, productIds: Set<string>, path = ''): Set<string> {
  const found = new Set<string>();
  if (!value || typeof value !== 'object') return found;
  if (Array.isArray(value)) {
    value.forEach(item => referencedProductIds(item, productIds, path).forEach(id => found.add(id)));
    return found;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const keyIsProductRef = /product.?ids?$/i.test(key) || /^product$/i.test(key);
    if (keyIsProductRef) {
      const values = Array.isArray(child) ? child : [child];
      for (const candidate of values) {
        const id = typeof candidate === 'string' || typeof candidate === 'number'
          ? String(candidate)
          : candidate && typeof candidate === 'object'
            ? String((candidate as Record<string, unknown>).id || (candidate as Record<string, unknown>).productId || '')
            : '';
        if (id && productIds.has(id)) found.add(id);
      }
    }
    referencedProductIds(child, productIds, key).forEach(id => found.add(id));
  }
  return found;
}

function r2Key(ref: string) {
  if (!ref.startsWith('r2:')) return '';
  const key = ref.slice(3);
  if (!(key.startsWith('products/') || key.startsWith('categories/'))) return '';
  if (!/^[A-Za-z0-9._/-]+$/.test(key)) return '';
  if (key.split('/').some(part => !part || part === '.' || part === '..')) return '';
  return key;
}

export function buildCategoryCascadePlan(input: CategoryCascadeInput) {
  const { category, categories, products, mediaAssets, referenceDocuments, categoryAliases = {} } = input;
  const targetProducts = products.filter(item => productBelongsToCategory(item.data, category, categories, categoryAliases));
  const targetProductIds = new Set(targetProducts.map(item => item.id));
  const candidateRefs = collectCategoryImageRefs([
    category.data,
    ...targetProducts.map(item => item.data),
  ]);

  const remainingDocuments = [
    ...products.filter(item => !targetProductIds.has(item.id)).map(item => item.data),
    ...categories.filter(item => item.id !== category.id).map(item => item.data),
    ...referenceDocuments.map(item => item.data),
  ];
  const retainedRefs = collectCategoryImageRefs(remainingDocuments);
  const referencedMediaAssetIds = new Set<string>();
  for (const document of referenceDocuments) {
    const walk = (value: unknown) => {
      if (!value || typeof value !== 'object') return;
      if (Array.isArray(value)) { value.forEach(walk); return; }
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        if (/mediaAssetId$/i.test(key) && (typeof child === 'string' || typeof child === 'number')) {
          referencedMediaAssetIds.add(String(child));
        }
        walk(child);
      }
    };
    walk(document.data);
  }

  for (const asset of mediaAssets) {
    if (referencedMediaAssetIds.has(asset.id)) {
      collectCategoryImageRefs(asset.data).forEach(ref => retainedRefs.add(ref));
    }
  }
  const unsharedRefs = new Set(Array.from(candidateRefs).filter(ref => !retainedRefs.has(ref)));

  const mediaAssetIds = mediaAssets
    .filter(asset => !referencedMediaAssetIds.has(asset.id))
    .filter(asset => {
      const refs = collectCategoryImageRefs(asset.data);
      return Array.from(refs).some(ref => unsharedRefs.has(ref));
    })
    .map(asset => asset.id);

  const blockedProductReferences = referenceDocuments.flatMap(document =>
    Array.from(referencedProductIds(document.data, targetProductIds)).map(productId => ({
      collection: document.collection,
      documentId: document.id,
      productId,
    })),
  );

  const r2Keys = Array.from(unsharedRefs).map(r2Key).filter(Boolean);
  const externalImageCount = Array.from(unsharedRefs).filter(ref => ref.startsWith('external:')).length;
  const sharedImageCount = candidateRefs.size - unsharedRefs.size;

  return {
    categoryId: category.id,
    categoryTitle: String(category.data.title || category.data.name || category.id),
    productIds: targetProducts.map(item => item.id),
    productCount: targetProducts.length,
    candidateImageCount: candidateRefs.size,
    r2Keys: Array.from(new Set(r2Keys)),
    r2ImageCount: new Set(r2Keys).size,
    externalImageCount,
    sharedImageCount,
    mediaAssetIds,
    blockedProductReferences,
  };
}

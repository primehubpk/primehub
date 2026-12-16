import { DeleteObjectCommand } from '@aws-sdk/client-s3';
import { NextResponse } from 'next/server';
import { revalidateTag } from 'next/cache';
import { publicProductCacheTag } from '@/lib/storefrontCachePolicy';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { authorizedWalletAdmin } from '@/lib/walletAdminSession';
import {
  getDualWriteMode,
  isSupabaseWriteConfigured,
  mirrorSupabaseDelete,
  recordMirrorFailure,
  supabasePrimaryDelete,
} from '@/lib/dualWriteServer';
import { buildCategoryCascadePlan, type CategoryCascadeDocument } from '@/lib/categoryCascade';
import { CATEGORY_ALIASES } from '@/lib/categoryUtils';
import { r2Client } from '@/lib/r2';

export const runtime = 'nodejs';

const PAGE_SIZE = 1000;
const MAX_ROWS = 100_000;
const PRIMARY_TABLES = ['products', 'categories', 'settings', 'reward_gifts', 'prime_skills'] as const;

type Row = CategoryCascadeDocument;

// Cloudflare Workers (live site) cannot run Firestore Admin. There the cascade reads/deletes Supabase only,
// skips the media-library (Firestore) check and therefore keeps image files in R2 rather than risk deleting a
// photo that a media-library entry still uses.
const onWorker = () => process.env.PH_CLOUDFLARE_WORKER === 'true';

function noStore(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function hasR2DeleteCredentials() {
  return Boolean(
    process.env.R2_ACCOUNT_ID?.trim()
    && process.env.R2_ACCESS_KEY_ID?.trim()
    && process.env.R2_SECRET_ACCESS_KEY?.trim(),
  );
}

function safeR2Key(value: string) {
  const key = String(value || '').trim();
  if (!/^(products|categories)\/[A-Za-z0-9._/-]+$/.test(key)) return '';
  if (key.split('/').some(part => !part || part === '.' || part === '..')) return '';
  return key;
}

async function listSupabaseDocuments(table: typeof PRIMARY_TABLES[number]): Promise<Row[]> {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (!base || !key) throw new Error('Supabase primary credentials are unavailable; no category changes were made.');

  const output: Row[] = [];
  for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
    const response = await fetch(
      `${base}/rest/v1/${table}?select=*&order=id.asc`,
      {
        method: 'GET',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          Range: `${offset}-${offset + PAGE_SIZE - 1}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!response.ok) throw new Error(`Supabase ${table} read failed (${response.status}); no category changes were made.`);
    const rows = await response.json() as any[];
    if (!Array.isArray(rows)) throw new Error(`Supabase ${table} returned an invalid response.`);
    output.push(...rows.map(row => ({
      id: String(row?.id || ''),
      data: { ...row, ...(row?.payload && typeof row.payload === 'object' ? row.payload : {}) },
    })).filter(row => row.id));
    if (rows.length < PAGE_SIZE) return output;
  }
  throw new Error(`Supabase ${table} exceeded the safe ${MAX_ROWS.toLocaleString()}-row read limit.`);
}

async function listFirebaseDocuments(collection: string): Promise<Row[]> {
  const snapshot = await getAdminDb().collection(collection).get();
  return snapshot.docs.map(doc => ({ id: doc.id, data: doc.data() || {} }));
}

async function loadDeletionSnapshot() {
  const db = onWorker() ? null : getAdminDb();
  const mode = getDualWriteMode();
  if (!db && mode !== 'supabase-primary') {
    throw new Error('The live server can only delete categories when Supabase is the primary database. Nothing was deleted.');
  }
  if (mode === 'supabase-primary' && !isSupabaseWriteConfigured()) {
    throw new Error('Supabase primary is not configured in this environment. No deletion was attempted.');
  }

  const list = (name: typeof PRIMARY_TABLES[number]) =>
    mode === 'supabase-primary' ? listSupabaseDocuments(name) : listFirebaseDocuments(name);

  const [products, categories, settings, rewardGifts, skills, mediaSnapshot] = await Promise.all([
    list('products'),
    list('categories'),
    list('settings'),
    list('reward_gifts'),
    list('prime_skills'),
    db ? db.collection('media_assets').get() : Promise.resolve(null),
  ]);

  const mediaAssets = mediaSnapshot ? mediaSnapshot.docs.map(doc => ({ id: doc.id, data: doc.data() || {} })) : [];
  const referenceDocuments = [
    ...settings.map(row => ({ ...row, collection: 'settings' })),
    ...rewardGifts.map(row => ({ ...row, collection: 'reward_gifts' })),
    ...skills.map(row => ({ ...row, collection: 'prime_skills' })),
  ];

  return { db, mode, products, categories, mediaAssets, referenceDocuments };
}

async function deletePrimaryDocument(
  collection: 'products' | 'categories',
  id: string,
  db: ReturnType<typeof getAdminDb> | null,
  mode: ReturnType<typeof getDualWriteMode>,
) {
  if (mode === 'supabase-primary') {
    await supabasePrimaryDelete({ table: collection, id });
    if (!db) return false; // Workers: Firebase is a stale copy there and cannot be reached.
    try {
      await db.collection(collection).doc(id).delete();
      return false;
    } catch (error) {
      console.error(`Category cascade ${collection}/${id} Firebase mirror delete failed`, error);
      await recordMirrorFailure(collection, id, 'delete', {}, 'firebase').catch(() => undefined);
      return true;
    }
  }

  if (!db) throw new Error('Firebase-primary deletion needs Firestore Admin. Nothing was deleted.');
  await db.collection(collection).doc(id).delete();
  const mirror = await mirrorSupabaseDelete({ table: collection, id });
  if (mirror.attempted && !mirror.ok) {
    await recordMirrorFailure(collection, id, 'delete', {}, 'supabase').catch(() => undefined);
    return true;
  }
  return false;
}

async function deleteR2Images(keys: string[]) {
  if (!keys.length) return { deleted: 0, failed: 0 };
  const safeKeys = Array.from(new Set(keys.map(safeR2Key).filter(Boolean)));
  if (safeKeys.length !== keys.length) throw new Error('Unsafe R2 image key rejected; no image deletion was attempted.');
  const client = r2Client();
  const bucket = process.env.R2_BUCKET_NAME?.trim() || 'primehub';
  const results = await Promise.allSettled(safeKeys.map(Key => client.send(new DeleteObjectCommand({ Bucket: bucket, Key }))));
  return {
    deleted: results.filter(result => result.status === 'fulfilled').length,
    failed: results.filter(result => result.status === 'rejected').length,
  };
}

function refreshCatalogCache(productIds: string[]) {
  revalidateTag('public-catalog', { expire: 0 });
  revalidateTag('public-categories', { expire: 0 });
  revalidateTag('salaar-catalog', 'max');
  revalidateTag('salaar-store-knowledge', 'max');
  revalidateTag('rewards', { expire: 0 });
  for (const id of productIds) revalidateTag(publicProductCacheTag(id), { expire: 0 });
}

export async function POST(request: Request) {
  const deletedSoFar: string[] = [];
  if (!authorizedWalletAdmin(request)) return noStore({ success: false, error: 'Authentication required.' }, 401);
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return noStore({ success: false, error: 'Origin mismatch.' }, 403);
  }

  try {
    const body = await request.json();
    const action = String(body?.action || '');
    const categoryId = String(body?.categoryId || '').trim();
    if (!categoryId || categoryId.length > 200) return noStore({ success: false, error: 'A valid category ID is required.' }, 400);
    if (action !== 'preview' && action !== 'delete') return noStore({ success: false, error: 'Unsupported category action.' }, 400);

    const snapshot = await loadDeletionSnapshot();
    const category = snapshot.categories.find(row => row.id === categoryId);
    if (!category) return noStore({ success: false, error: 'Category not found in the authoritative catalog.' }, 404);

    const plan = buildCategoryCascadePlan({
      category,
      categories: snapshot.categories,
      products: snapshot.products,
      mediaAssets: snapshot.mediaAssets,
      referenceDocuments: snapshot.referenceDocuments,
      categoryAliases: CATEGORY_ALIASES,
    });

    const preview = {
      categoryId: plan.categoryId,
      categoryTitle: plan.categoryTitle,
      productCount: plan.productCount,
      candidateImageCount: plan.candidateImageCount,
      r2ImageCount: plan.r2ImageCount,
      externalImageCount: plan.externalImageCount,
      sharedImageCount: plan.sharedImageCount,
      blockedReferences: plan.blockedProductReferences.length,
      mediaAssetCount: plan.mediaAssetIds.length,
      imagesKept: !snapshot.db,
    };

    if (action === 'preview') return noStore({ success: true, preview });

    if (String(body?.confirmTitle || '') !== plan.categoryTitle) {
      return noStore({ success: false, error: 'Category name confirmation did not match. Nothing was deleted.' }, 400);
    }
    if (plan.blockedProductReferences.length) {
      return noStore({
        success: false,
        error: 'Some products in this category are still linked from Rewards or storefront settings. Remove those links first.',
        blockedReferences: plan.blockedProductReferences.length,
      }, 409);
    }
    if (snapshot.db && plan.r2ImageCount > 0 && !hasR2DeleteCredentials()) {
      return noStore({ success: false, error: 'R2 deletion credentials are unavailable. No products or category records were deleted.' }, 503);
    }

    let mirrorWarnings = 0;
    const deletedProductIds: string[] = deletedSoFar;
    for (const productId of plan.productIds) {
      const warning = await deletePrimaryDocument('products', productId, snapshot.db, snapshot.mode);
      if (warning) mirrorWarnings += 1;
      deletedProductIds.push(productId);
    }

    const categoryMirrorWarning = await deletePrimaryDocument('categories', categoryId, snapshot.db, snapshot.mode);
    if (categoryMirrorWarning) mirrorWarnings += 1;

    let mediaAssetsDeleted = 0;
    let mediaAssetFailures = 0;
    const mediaDb = snapshot.db;
    if (mirrorWarnings === 0 && mediaDb) {
      const results = await Promise.allSettled(
        plan.mediaAssetIds.map(id => mediaDb.collection('media_assets').doc(id).delete()),
      );
      mediaAssetsDeleted = results.filter(result => result.status === 'fulfilled').length;
      mediaAssetFailures = results.filter(result => result.status === 'rejected').length;
    }

    let imagesDeleted = 0;
    let imagesFailed = 0;
    let imageCleanupSkippedReason = '';
    if (!snapshot.db) {
      imageCleanupSkippedReason = 'Live server: photo files were kept in storage (the media-library check runs only on the local admin).';
    } else if (mirrorWarnings > 0) {
      imageCleanupSkippedReason = 'A database mirror needs repair; image files were retained to protect any stale references.';
    } else if (mediaAssetFailures > 0) {
      imageCleanupSkippedReason = 'Some shared media-library records could not be removed; image files were retained.';
    } else {
      const result = await deleteR2Images(plan.r2Keys);
      imagesDeleted = result.deleted;
      imagesFailed = result.failed;
    }

    refreshCatalogCache(deletedProductIds);

    return noStore({
      success: true,
      categoryId,
      categoryTitle: plan.categoryTitle,
      deletedProducts: deletedProductIds.length,
      deletedCategory: true,
      deletedMediaAssets: mediaAssetsDeleted,
      deletedR2Images: imagesDeleted,
      failedR2Images: imagesFailed,
      externalImagesDetached: plan.externalImageCount,
      sharedImagesRetained: plan.sharedImageCount,
      mirrorWarnings,
      imageCleanupSkippedReason,
    });
  } catch (error) {
    console.error('Admin category cascade error', error);
    // Some products may already be gone: refresh the storefront and ask the admin to run it again.
    if (deletedSoFar.length) refreshCatalogCache(deletedSoFar);
    return noStore({
      success: false,
      error: `${error instanceof Error ? error.message : 'Category deletion failed.'}${deletedSoFar.length ? ` ${deletedSoFar.length} product(s) were already deleted; please run the delete again to finish.` : ''}`,
    }, 500);
  }
}

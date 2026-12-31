import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { refuseBot } from '@/lib/botAuth';
import { read } from '@/lib/db';
import { FormError, saveProducts, type Payload, type Stored } from '@/lib/products';
import { sizeInfo } from '@/lib/sizes';
import { slugify } from '@/lib/text';

export const runtime = 'nodejs';

const text = (value: unknown) => String(value ?? '').trim();
const amount = (value: unknown, fallback = 0) => (value === undefined || value === null || value === '' || !Number.isFinite(Number(value)) ? fallback : Number(value));
const list = (value: unknown) => (Array.isArray(value) ? value : []);

/** The fields and answers are the ones the upload bot already uses. */
function readProduct(body: Payload) {
  const title = text(body.title);
  const category = text(body.category);
  const originalPrice = amount(body.originalPrice ?? body.price);
  const price = amount(body.price, originalPrice);
  if (!title || !category || !originalPrice) throw new FormError('title, originalPrice and category are required.');
  if (price > originalPrice) throw new FormError('Discount price cannot be higher than original price.');
  const images = list(body.images).map(text).filter(Boolean).slice(0, 12);
  const used = new Set<string>();
  const variantMatrix = list(body.variantMatrix).map((row: Payload, index) => {
    // Bots have sent one id for every size before; the shop needs each size to have its own.
    const wanted = text(row?.id) || slugify(`${row?.color ?? ''} ${sizeInfo(text(row?.size)).short}`) || 'one';
    const id = used.has(wanted) ? `${wanted}-${index + 1}` : wanted;
    used.add(id);
    return { ...row, id, stock: Math.max(0, amount(row?.stock, 30)) };
  });
  return {
    title, name: title, category, price, originalPrice, slug: text(body.slug) || slugify(title), description: text(body.description), stock: Math.max(0, amount(body.stock, 30)),
    imageUrl: text(body.imageUrl) || images[0] || '', images, colorImages: body.colorImages ?? {}, variantColors: list(body.variantColors), variantOptions: list(body.variantOptions), variantMatrix,
    hasVariants: variantMatrix.length > 0, featured: body.featured === true, published: body.published !== false, active: true, isWholesale: body.isWholesale === true, videoUrl: text(body.videoUrl), priceBucketIds: list(body.priceBucketIds).map(text),
  };
}

export async function POST(request: Request) {
  const refused = refuseBot(request);
  if (refused) return refused;
  try {
    const product = readProduct(await request.json().catch(() => ({})));
    const [before] = await read<Stored>('products', { select: 'id,payload', 'payload->>slug': `eq.${product.slug}`, limit: '1' }, { service: true });
    const id = before?.id ?? randomBytes(10).toString('hex');
    await saveProducts([{ id, payload: { ...before?.payload, ...product, createdAt: before?.payload.createdAt ?? new Date().toISOString() } }]);
    return NextResponse.json({ success: true, id, slug: product.slug, created: !before }, { status: before ? 200 : 201, headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const invalid = error instanceof FormError;
    if (!invalid) console.error('[bot]', error instanceof Error ? error.message : 'unknown');
    return NextResponse.json({ success: false, error: { code: invalid ? 'INVALID_PRODUCT' : 'INTERNAL_ERROR', message: invalid ? error.message : 'Product could not be saved.' } }, { status: invalid ? 400 : 500, headers: { 'Cache-Control': 'no-store' } });
  }
}

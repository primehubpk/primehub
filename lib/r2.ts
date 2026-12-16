import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

async function loadSharp() {
  if (process.env.PH_CLOUDFLARE_WORKER === 'true') {
    throw new Error('Sharp image compression is not available in the Cloudflare Worker runtime.');
  }
  const sharpModule = await import('sharp');
  return sharpModule.default;
}

const PUBLIC_BASE = (
  process.env.R2_PUBLIC_BASE_URL ||
  'https://images.primehubmall.com'
).replace(/\/+$/, '');

function requiredEnv(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

function safeStem(originalName: string) {
  return (originalName || 'image')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'image';
}

function safePathPart(value: string) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96) || 'anonymous';
}

function safeImageExtension(contentType: string) {
  switch (contentType.toLowerCase()) {
    case 'image/jpeg': return 'jpg';
    case 'image/png': return 'png';
    case 'image/webp': return 'webp';
    case 'image/avif': return 'avif';
    case 'image/gif': return 'gif';
    default: return '';
  }
}

export function r2Client() {
  const accountId = requiredEnv('R2_ACCOUNT_ID');
  return new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requiredEnv('R2_ACCESS_KEY_ID'),
      secretAccessKey: requiredEnv('R2_SECRET_ACCESS_KEY'),
    },
  });
}

export const MAX_PRODUCT_IMAGE_BYTES = 100_000;

export async function compressForR2(buffer: Buffer) {
  const sharp = await loadSharp();
  // Preserve every source edge and its natural aspect ratio; no blur padding.
  for (const side of [800, 720, 640, 560, 480]) {
    for (const quality of [80, 72, 64, 56, 48]) {
      const output = await sharp(buffer)
        .rotate()
        .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
        .webp({ quality, smartSubsample: true })
        .toBuffer();
      if (output.length <= MAX_PRODUCT_IMAGE_BYTES) return output;
    }
  }
  throw new Error('Product image cannot be encoded within 100 KB.');
}

export async function compressSalaarImageForR2(buffer: Buffer) {
  const sharp = await loadSharp();
  let output = await sharp(buffer)
    .rotate()
    .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 72, smartSubsample: true })
    .toBuffer();

  if (output.length > 900 * 1024) {
    output = await sharp(output)
      .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 60, smartSubsample: true })
      .toBuffer();
  }

  if (output.length > 1200 * 1024) {
    output = await sharp(output)
      .resize({ width: 768, height: 768, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 52, smartSubsample: true })
      .toBuffer();
  }

  return output;
}

export function r2ObjectKey(originalName: string) {
  return `products/${Date.now()}-${safeStem(originalName)}.webp`;
}

export function salaarR2ObjectKey(sessionId: string, originalName: string, contentType = 'image/webp') {
  const extension = safeImageExtension(contentType);
  if (!extension) throw new Error('Unsupported customer image type.');
  const random = crypto.randomUUID().slice(0, 8);
  return `salaar/${safePathPart(sessionId)}/${Date.now()}-${random}-${safeStem(originalName)}.${extension}`;
}

export function r2PublicUrl(key: string) {
  return `${PUBLIC_BASE}/${key.replace(/^\/+/, '')}`;
}

export async function uploadImageToR2(body: Buffer, key: string, contentType: string) {
  const bucket = process.env.R2_BUCKET_NAME?.trim() || 'primehub';
  await r2Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  return r2PublicUrl(key);
}

export async function uploadWebpToR2(body: Buffer, key: string) {
  return uploadImageToR2(body, key, 'image/webp');
}

export function isR2PublicUrl(url: string) {
  const value = (url || '').trim();
  return /^https:\/\/images\.primehubmall\.com\//i.test(value) ||
    /^https:\/\/pub-[a-z0-9]+\.r2\.dev\//i.test(value);
}

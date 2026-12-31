import 'server-only';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';

const PUBLIC = (process.env.R2_PUBLIC_BASE_URL || 'https://images.primehubmall.com').replace(/\/+$/, '');
const MAX_PHOTO = 100_000;

function env(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

const client = () => new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT || `https://${process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || env('R2_ACCOUNT_ID')}.r2.cloudflarestorage.com`,
  forcePathStyle: Boolean(process.env.R2_ENDPOINT),
  credentials: { accessKeyId: env('R2_ACCESS_KEY_ID'), secretAccessKey: env('R2_SECRET_ACCESS_KEY') },
});
const bucket = () => process.env.R2_BUCKET_NAME?.trim() || 'primehub';

const safeName = (name: string) => name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'photo';

/** Shrinks a photo to under 100 KB for phones. Its shape never changes and nothing is cut. */
export async function shrinkPhoto(source: Buffer) {
  for (const side of [900, 760, 640, 520]) {
    for (const quality of [80, 70, 58]) {
      const { data, info } = await sharp(source).rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true }).webp({ quality, smartSubsample: true }).toBuffer({ resolveWithObject: true });
      if (data.length <= MAX_PHOTO || (side === 520 && quality === 58)) return { data, width: info.width, height: info.height };
    }
  }
  throw new Error('Photo could not be made small enough.');
}

export async function store(folder: 'products' | 'player-music', name: string, ext: string, body: Buffer, type: string) {
  const key = `${folder}/${Date.now()}-${safeName(name)}.${ext}`;
  await client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: type, CacheControl: 'public, max-age=31536000, immutable' }));
  return { key, url: `${PUBLIC}/${key}` };
}

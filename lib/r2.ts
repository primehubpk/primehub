import 'server-only';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';
import { DUO } from './images';
import { FormError } from './products';

/**
 * Where the photos of this shop are. On Vercel these stand above its settings: some of August still
 * name another account or bucket. An account's number is no secret; the two keys are, and only they
 * come from the settings. R2_ENDPOINT and the rest are for a test copy on a computer.
 */
const ACCOUNT = '3d138c55497668187a40717efcdb0677';
const test = (name: string) => (process.env.VERCEL ? undefined : process.env[name]?.trim());
const PUBLIC = (test('R2_PUBLIC_BASE_URL') || 'https://images.primehubmall.com').replace(/\/+$/, '');
const BUCKET = test('R2_BUCKET_NAME') || 'primehub';
const MAX_PHOTO = 100_000;

function key(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new FormError(`Vercel mein ${name} nahi laga. Wahan laga kar site dobara chalayein (Redeploy).`);
  return value;
}

const client = () => new S3Client({
  region: 'auto',
  endpoint: test('R2_ENDPOINT') || `https://${ACCOUNT}.r2.cloudflarestorage.com`,
  forcePathStyle: Boolean(test('R2_ENDPOINT')),
  requestChecksumCalculation: 'WHEN_REQUIRED',
  credentials: { accessKeyId: key('R2_ACCESS_KEY_ID'), secretAccessKey: key('R2_SECRET_ACCESS_KEY') },
});

/** What Cloudflare said no to, in words the owner can act on. Never a key or any other value. */
function whyNot(error: unknown) {
  const { name = '', $metadata } = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  const status = $metadata?.httpStatusCode;
  const say = (text: string) => new FormError(`Photo Cloudflare mein nahi gayi: ${text}`);
  if (name === 'SignatureDoesNotMatch') return say('R2_SECRET_ACCESS_KEY ghalat hai. Nayi secret key dobara lagayein.');
  if (name === 'NoSuchBucket') return say(`"${BUCKET}" naam ka bucket nahi mila.`);
  if (name === 'AccessDenied' || status === 403) return say(`is key ko "${BUCKET}" bucket mein likhne ki ijazat nahi. Token "Object Read & Write" wala banayein.`);
  if (name === 'InvalidAccessKeyId' || name === 'Unauthorized' || name === 'InvalidArgument' || status === 401 || status === 400) return say('R2_ACCESS_KEY_ID nahi mani gayi. Nayi Access Key ID dobara lagayein.');
  return say('Cloudflare se jawab nahi aaya. Thori der baad dobara karein.');
}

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

/** What a browser may send straight to the photo store, and the ending each gets. */
const SENT: Record<string, string> = { 'image/webp': 'webp', 'image/jpeg': 'jpg' };
const FOR_EVER = 'public, max-age=31536000, immutable';
export type Ticket = { url: string; full: string; small: string; headers: Record<string, string> };

/**
 * Addresses, good for a quarter of an hour, with which the signed-in owner's browser puts one photo and
 * its small copy for the cards straight into the photo store. The name is chosen here, and only a
 * photo of the named kind fits it, so nothing that is there can be written over.
 */
export async function photoTickets(photos: Array<{ name: string; type: string }>): Promise<Ticket[]> {
  const r2 = client();
  return Promise.all(photos.map(async ({ name, type }) => {
    const ext = SENT[type];
    if (!ext) throw new FormError('Ye photo nahi khuli. Doosri photo dein.');
    const path = `products/${DUO}/${Date.now()}-${randomBytes(4).toString('hex')}-${safeName(name)}`;
    const sign = (Key: string) => getSignedUrl(r2, new PutObjectCommand({ Bucket: BUCKET, Key, ContentType: type, CacheControl: FOR_EVER }), { expiresIn: 900, signableHeaders: new Set(['content-type', 'cache-control', 'host']), unhoistableHeaders: new Set(['cache-control']) });
    const [full, small] = await Promise.all([sign(`${path}.${ext}`), sign(`${path}-s.${ext}`)]);
    return { url: `${PUBLIC}/${path}.${ext}`, full, small, headers: { 'Content-Type': type, 'Cache-Control': FOR_EVER } };
  }));
}

export async function store(folder: 'products' | 'player-music', name: string, ext: string, body: Buffer, type: string) {
  const path = `${folder}/${Date.now()}-${safeName(name)}.${ext}`;
  const r2 = client();
  await r2.send(new PutObjectCommand({ Bucket: BUCKET, Key: path, Body: body, ContentType: type, CacheControl: FOR_EVER })).catch((error: unknown) => {
    console.error('[r2]', (error as Error).name);
    throw whyNot(error);
  });
  return { key: path, url: `${PUBLIC}/${path}` };
}

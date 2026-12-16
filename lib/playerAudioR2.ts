import 'server-only';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { r2Client, r2PublicUrl } from '@/lib/r2';

export const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

const TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  aac: 'audio/aac',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  webm: 'audio/webm',
};

export function audioExtensionFor(fileName: string): string | null {
  const match = /\.([a-z0-9]{2,5})$/i.exec(String(fileName || ''));
  const ext = match ? match[1].toLowerCase() : '';
  return TYPES[ext] ? ext : null;
}

function safeStem(fileName: string) {
  return String(fileName || 'track')
    .replace(/\.[^.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'track';
}

/** Uploads one admin-approved audio file to the existing R2 bucket and returns its public URL and key. */
export async function uploadAudioToR2(body: Buffer, fileName: string, ext: string) {
  const bucket = process.env.R2_BUCKET_NAME?.trim() || 'primehub';
  const key = `player-music/${Date.now()}-${safeStem(fileName)}.${ext}`;
  await r2Client().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: TYPES[ext],
      CacheControl: 'public, max-age=31536000, immutable',
    }),
  );
  return { url: r2PublicUrl(key), key };
}

/** Removes one player audio file (only keys under player-music/). */
export async function deleteAudioFromR2(key: string) {
  if (!/^player-music\/[a-z0-9._-]+$/.test(key)) throw new Error('Unsafe audio key.');
  const bucket = process.env.R2_BUCKET_NAME?.trim() || 'primehub';
  await r2Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

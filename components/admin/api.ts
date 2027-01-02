'use client';

/** Talks to the admin routes. Every failure becomes one plain sentence. */
export async function call<T = { ok: true }>(path: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', body?: object | FormData): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/admin/${path}`, {
      method,
      ...(body instanceof FormData ? { body } : body ? { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } } : {}),
    });
  } catch {
    throw new Error('Internet ruk gaya. Dobara koshish karein.');
  }
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && path !== 'session') window.dispatchEvent(new Event('admin-signed-out'));
  if (!response.ok) throw new Error(data.error ?? 'Kaam nahi hua. Dobara koshish karein.');
  return data as T;
}

export const say = (error: unknown) => (error instanceof Error ? error.message : 'Kaam nahi hua.');

export type UploadedPhoto = { url: string; width: number; height: number };

/** The whole photo in two sizes: for the opened design, and small for the cards on a phone. Nothing is ever cut off. */
const FULL = { side: 1200, most: 180_000 };
const SMALL = { side: 640, most: 60_000 };
type Made = { full: Blob; small: Blob; width: number; height: number };

function drawn(picture: ImageBitmap, side: number) {
  const scale = Math.min(1, side / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const paint = canvas.getContext('2d')!;
  // A see-through picture gets white behind it; as a JPEG it would turn black.
  paint.fillStyle = '#fff';
  paint.fillRect(0, 0, canvas.width, canvas.height);
  paint.imageSmoothingQuality = 'high';
  paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas;
}
const written = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Photo choti nahi ho saki.'))), type, quality));

async function packed(canvas: HTMLCanvasElement, type: string, most: number) {
  let blob = await written(canvas, type, 0.86);
  for (const quality of [0.78, 0.68, 0.56]) { if (blob.size <= most) break; blob = await written(canvas, type, quality); }
  return blob;
}

async function bothSizes(file: Blob): Promise<Made> {
  // Opened the way the phone held it, so none lies on its side.
  const picture = await createImageBitmap(file).catch(() => { throw new Error('Ye photo nahi khuli. Doosri photo dein.'); });
  try {
    const large = drawn(picture, FULL.side);
    // An iPhone cannot write WebP and gives another kind back; then both are JPEG.
    const type = (await written(drawn(picture, 8), 'image/webp', 0.5)).type === 'image/webp' ? 'image/webp' : 'image/jpeg';
    const full = await packed(large, type, FULL.most);
    const small = await packed(drawn(picture, SMALL.side), type, SMALL.most);
    return { full, small, width: large.width, height: large.height };
  } finally { picture.close(); }
}

type Ticket = { url: string; full: string; small: string; headers: Record<string, string> };
const send = async (url: string, body: Blob, headers: Record<string, string>) => {
  for (let time = 1; ; time += 1) {
    const response = await fetch(url, { method: 'PUT', body, headers }).catch(() => null);
    if (response?.ok) return;
    if (time === 3) throw new Error(response ? `Cloudflare ne photo nahi li (${response.status}).` : 'Internet ruk gaya. Dobara koshish karein.');
    await new Promise((wait) => window.setTimeout(wait, 700 * time));
  }
};

/** Set once the direct way has failed and the other one worked, so the next photos do not try it again. */
let shut = false;

/**
 * Sends one photo straight from this phone to the photo store: the site only hands out an address that
 * is good for some minutes, so no photo passes through Vercel. If that way is shut, the old one is taken.
 */
export async function uploadPhoto(file: Blob, name = file instanceof File ? file.name : 'photo'): Promise<UploadedPhoto> {
  const { full, small, width, height } = await bothSizes(file);
  const other = async () => {
    const form = new FormData();
    form.append('file', full, `${name.replace(/\.\w+$/, '') || 'photo'}.${full.type === 'image/webp' ? 'webp' : 'jpg'}`);
    return call<UploadedPhoto>('upload', 'POST', form);
  };
  if (shut) return other();
  const { tickets: [ticket] } = await call<{ tickets: Ticket[] }>('upload/sign', 'POST', { photos: [{ name, type: full.type }] });
  try {
    await Promise.all([send(ticket.full, full, ticket.headers), send(ticket.small, small, ticket.headers)]);
    return { url: ticket.url, width, height };
  } catch {
    const saved = await other();
    shut = true;
    return saved;
  }
}

/** Runs the work on all of them, a few at a time, so many photos go fast and a phone is not overrun. */
export async function fewAtOnce<T>(items: T[], work: (item: T, index: number) => Promise<void>, few = 4) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(few, items.length) }, async () => { while (next < items.length) { const at = next; next += 1; await work(items[at], at); } }));
}

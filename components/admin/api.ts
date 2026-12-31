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

/** Makes a phone photo small enough to send. The whole photo is kept; only its size shrinks. */
export async function uploadPhoto(file: File): Promise<UploadedPhoto> {
  let body: Blob = file;
  if (file.size > 1_500_000) {
    const picture = await createImageBitmap(file).catch(() => { throw new Error('Ye photo nahi khuli. Doosri photo dein.'); });
    const scale = Math.min(1, 1800 / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    body = await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Photo choti nahi ho saki.'))), 'image/jpeg', 0.9));
  }
  const form = new FormData();
  form.append('file', body, file.name.replace(/\.\w+$/, '') + (body === file ? (/\.\w+$/.exec(file.name)?.[0] ?? '.jpg') : '.jpg'));
  return call<UploadedPhoto>('upload', 'POST', form);
}

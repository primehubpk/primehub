'use client';

/**
 * Photo search runs on the customer's own phone: a small DINOv2 model turns a photo into 384
 * numbers, which are compared with the ready-made numbers of every product photo.
 * No AI key, no cost per search, and the photo never leaves the phone.
 */
const MODEL = 'Xenova/dinov2-small';
const FILES = '/visual-search';

type Index = { dims: number; ids: string[]; vectors: Int8Array };
type Engine = (picture: HTMLCanvasElement) => Promise<Float32Array>;
export type Found = { id: string; score: number };

/*
 * Measured on 1 Jan 2027 with 540 changed photos of 90 designs (other background, cropped, other
 * light, tilted, screenshot, all at once): the right design was first in 81%, in the first twelve in
 * 96%. With another real photo of the same design (126 designs): first 60%, first twelve 95%.
 * Under these limits "the same design" was wrong in about 1 of 70 photos.
 */
const SAME = { score: 0.88, lead: 0.06, identical: 0.97 };
/** The whole photo, then closer on its middle: on someone else's picture the background then counts less. */
const CROPS = [1, 0.72, 0.55];

let index: Promise<Index> | null = null;
let engine: Promise<Engine> | null = null;

function loadIndex() {
  index ??= Promise.all([
    fetch(`${FILES}/meta.json`).then((response) => response.json()),
    fetch(`${FILES}/vectors.bin`).then((response) => response.arrayBuffer()),
  ]).then(([meta, buffer]) => ({
    dims: Number(meta.dims),
    ids: (meta.rows as Array<[string, string]>).map(([id]) => id),
    vectors: new Int8Array(buffer),
  })).catch((error) => { index = null; throw error; });
  return index;
}

function loadEngine() {
  engine ??= (async (): Promise<Engine> => {
    const lib = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${window.location.origin}${FILES}/lib/transformers.min.js`);
    lib.env.allowRemoteModels = false;
    lib.env.allowLocalModels = true;
    lib.env.localModelPath = `${FILES}/model/`;
    lib.env.backends.onnx.wasm.wasmPaths = { mjs: `${FILES}/lib/ort-wasm-simd-threaded.mjs`, wasm: `${FILES}/lib/ort-wasm-simd-threaded.wasm` };
    const processor = await lib.AutoProcessor.from_pretrained(MODEL);
    const model = await lib.AutoModel.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm' });
    return async (picture) => {
      const output = await model(await processor(await lib.RawImage.fromCanvas(picture)));
      const hidden = output.last_hidden_state;
      const vector = Float32Array.from((hidden.data as Float32Array).slice(0, hidden.dims[2]));
      const length = Math.hypot(...vector) || 1;
      return vector.map((value) => value / length);
    };
  })().catch((error) => { engine = null; throw error; });
  return engine;
}

/** Starts the download early, while the customer is still choosing a photo. */
export function warmUp() {
  void loadIndex().catch(() => undefined);
  void loadEngine().catch(() => undefined);
}

export async function ready() {
  for (let attempt = 1; ; attempt += 1) {
    try {
      await Promise.all([loadIndex(), loadEngine()]);
      return;
    } catch (error) {
      if (attempt >= 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

/** A part of the photo, small enough for a phone. 1 is all of it; less is a square around its middle. */
function part(photo: ImageBitmap, share: number) {
  const side = Math.min(photo.width, photo.height) * share;
  const [width, height] = share === 1 ? [photo.width, photo.height] : [side, side];
  const scale = Math.min(1, 448 / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d')!.drawImage(photo, (photo.width - width) / 2, (photo.height - height) / 2, width, height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const against = (vectors: Int8Array, start: number, looks: Float32Array[]) => {
  let best = -1;
  for (const look of looks) {
    let dot = 0;
    for (let d = 0; d < look.length; d += 1) dot += vectors[start + d] * look[d];
    if (dot / 127 > best) best = dot / 127;
  }
  return best;
};

/** The customer's photo as numbers, once for every crop. */
export async function readPhoto(file: Blob) {
  const [embed, photo] = await Promise.all([loadEngine(), createImageBitmap(file)]);
  const looks: Float32Array[] = [];
  for (const share of CROPS) looks.push(await embed(part(photo, share)));
  photo.close();
  return looks;
}

/** Every design, the most alike first. */
export async function rank(looks: Float32Array[]): Promise<Found[]> {
  const { dims, ids, vectors } = await loadIndex();
  const best = new Map<string, number>();
  const note = (id: string, score: number) => { if (score > (best.get(id) ?? -1)) best.set(id, score); };
  ids.forEach((id, row) => note(id, against(vectors, row * dims, looks)));
  for (const [id, vector] of Object.entries(own())) note(id, against(Int8Array.from(vector), 0, looks));
  return [...best].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}

/**
 * Products that came after the ready-made list was built are read on the phone itself, a few at a
 * time, and remembered there. So a new design can be found by photo from its first day.
 */
const OWN = 'primehub-photo-numbers', MOST_NEW = 40;
function own(): Record<string, number[]> {
  try { return JSON.parse(localStorage.getItem(OWN) ?? '{}'); } catch { return {}; }
}
export async function learnNew(all: string[], photoOf: (id: string) => string) {
  const { ids } = await loadIndex();
  const known = new Set(ids), mine = own();
  const fresh = all.filter((id) => !known.has(id) && !mine[id]).slice(0, MOST_NEW);
  if (!fresh.length) return false;
  const embed = await loadEngine();
  for (const id of fresh) {
    try {
      const response = await fetch(photoOf(id));
      if (!response.ok) continue;
      const photo = await createImageBitmap(await response.blob());
      mine[id] = Array.from(await embed(part(photo, 1)), (value) => Math.round(value * 127));
      photo.close();
    } catch { /* this one stays out until the next search */ }
  }
  try { localStorage.setItem(OWN, JSON.stringify(mine)); } catch { /* no room: read again next time */ }
  return true;
}

export function sameDesigns(found: Found[]) {
  const [top, second] = found;
  if (!top) return [];
  if (top.score >= SAME.identical) return found.filter((item) => item.score >= top.score - 0.01);
  return top.score >= SAME.score && top.score - (second?.score ?? 0) >= SAME.lead ? [top] : [];
}

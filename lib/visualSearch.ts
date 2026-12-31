'use client';

/**
 * Photo search runs on the customer's own phone: a small DINOv2 model turns a photo into 384
 * numbers, which are compared with the ready-made numbers of every product photo.
 * No AI key, no cost per search, and the photo never leaves the phone.
 */
const MODEL = 'Xenova/dinov2-small';
const FILES = '/visual-search';

type Index = { dims: number; ids: string[]; vectors: Int8Array };
type Engine = (file: Blob) => Promise<Float32Array>;
export type Found = { id: string; score: number };

// Measured on 60 customer-style photos (Dec 2026): these limits called no wrong product "same".
const SAME = { score: 0.85, lead: 0.05, identical: 0.97 };
const SIMILAR = 0.55;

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
    return async (file) => {
      const output = await model(await processor(await lib.RawImage.fromBlob(file)));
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

export async function findByPhoto(file: Blob): Promise<Found[]> {
  const [{ dims, ids, vectors }, embed] = await Promise.all([loadIndex(), loadEngine()]);
  const wanted = await embed(file);
  const best = new Map<string, number>();
  ids.forEach((id, row) => {
    let dot = 0;
    for (let d = 0; d < dims; d += 1) dot += vectors[row * dims + d] * wanted[d];
    const score = dot / 127;
    if (score > (best.get(id) ?? -1)) best.set(id, score);
  });
  return [...best].map(([id, score]) => ({ id, score })).filter((item) => item.score >= SIMILAR).sort((a, b) => b.score - a.score);
}

export function sameDesigns(found: Found[]) {
  const [top, second] = found;
  if (!top) return [];
  if (top.score >= SAME.identical) return found.filter((item) => item.score >= top.score - 0.01);
  return top.score >= SAME.score && top.score - (second?.score ?? 0) >= SAME.lead ? [top] : [];
}

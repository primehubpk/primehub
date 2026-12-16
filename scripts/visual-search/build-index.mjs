// Builds the photo-search index: one DINOv2-small embedding per product photo (main + design photos).
// Reads the live catalogue (GET only) and writes two static files the website loads on demand:
//   <out>/meta.json   { model, dims, rows: [[productId, imageUrl], ...] }
//   <out>/vectors.bin int8 vectors, row-major, L2-normalised then scaled by 127
// Usage: node build-index.mjs <path-to-.env.local> <outDir>
import fs from 'node:fs';
import path from 'node:path';
import { AutoProcessor, AutoModel, RawImage, env as hf } from '@huggingface/transformers';

hf.cacheDir = './model-cache';
const MODEL = 'Xenova/dinov2-small';
const MAX_IMAGES_PER_PRODUCT = 12;
const [envPath, outDir] = process.argv.slice(2);
const env = Object.fromEntries(fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  .filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')]; }));
const url = (env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, '');
const key = env.SUPABASE_SERVICE_ROLE_KEY;

const products = [];
for (let from = 0; ; from += 1000) {
  const r = await fetch(`${url}/rest/v1/products?select=id,payload&order=id.asc&offset=${from}&limit=1000`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  const page = await r.json();
  products.push(...page);
  if (page.length < 1000) break;
}

const jobs = [];
for (const row of products) {
  const p = row.payload || {};
  if (p.active === false || p.published === false) continue;
  const urls = [p.imageUrl, p.image, ...(Array.isArray(p.images) ? p.images : []),
    ...[...(p.variantMatrix || []), ...(p.variants || [])].filter((v) => v && v.active !== false && v.hidden !== true).map((v) => v.imageUrl)]
    .map((u) => (typeof u === 'string' ? u.trim() : '')).filter((u) => /^https:\/\//i.test(u));
  [...new Set(urls)].slice(0, MAX_IMAGES_PER_PRODUCT).forEach((u) => jobs.push([row.id, u]));
}
// Repaired photos that the storefront shows (and customers screenshot) instead of the stored ones.
const liveIds = new Set(products.filter((r) => r.payload?.active !== false && r.payload?.published !== false).map((r) => r.id));
const known = new Set(jobs.map((j) => j[1]));
for (const extra of process.argv.slice(4)) {
  try {
    for (const item of JSON.parse(fs.readFileSync(extra, 'utf8'))) {
      if (liveIds.has(item.productId) && typeof item.newUrl === 'string' && /^https:\/\//.test(item.newUrl) && !known.has(item.newUrl)) {
        jobs.push([item.productId, item.newUrl]); known.add(item.newUrl);
      }
    }
  } catch { /* optional */ }
}
console.log(`products=${products.length} images=${jobs.length}`);

const processor = await AutoProcessor.from_pretrained(MODEL);
const model = await AutoModel.from_pretrained(MODEL, { dtype: 'q8' });
fs.mkdirSync(outDir, { recursive: true });
const progressFile = path.join(outDir, 'progress.txt');
const rows = [];
const chunks = [];
let failed = 0;
for (let i = 0; i < jobs.length; i += 1) {
  const [productId, imageUrl] = jobs[i];
  try {
    const image = await RawImage.read(imageUrl);
    const out = await model(await processor(image));
    const D0 = out.last_hidden_state.dims[2];
    const v = Array.from(out.last_hidden_state.data.slice(0, D0)); // DINOv2 CLS token
    const norm = Math.hypot(...v) || 1;
    chunks.push(Int8Array.from(v, (x) => Math.max(-127, Math.min(127, Math.round((x / norm) * 127)))));
    rows.push([productId, imageUrl]);
  } catch {
    failed += 1;
  }
  if (i % 20 === 0) fs.writeFileSync(progressFile, `${i + 1}/${jobs.length} failed=${failed}`);
}
const dims = chunks[0]?.length || 512;
const all = new Int8Array(chunks.length * dims);
chunks.forEach((c, i) => all.set(c, i * dims));
fs.writeFileSync(path.join(outDir, 'vectors.bin'), Buffer.from(all.buffer));
fs.writeFileSync(path.join(outDir, 'meta.json'), JSON.stringify({ model: MODEL, dims, builtAt: new Date().toISOString(), rows }));
fs.writeFileSync(progressFile, `DONE ${rows.length}/${jobs.length} failed=${failed}`);
console.log(`DONE rows=${rows.length} failed=${failed}`);



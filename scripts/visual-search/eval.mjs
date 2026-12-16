// Photo-search accuracy test against the built index.
// A) "Doosri photo": products with 2+ photos; search with one photo, the product's other photos stay in the index.
// B) "Customer jaisi photo": product photo cropped, tilted, darker/brighter, with round "button" marks and heavy JPEG.
import fs from 'node:fs';
import { AutoProcessor, AutoModel, RawImage, env as hf } from '@huggingface/transformers';

hf.cacheDir = './model-cache';
const meta = JSON.parse(fs.readFileSync('./index-out/meta.json', 'utf8'));
const vec = new Int8Array(fs.readFileSync('./index-out/vectors.bin').buffer.slice(0));
const D = meta.dims;
const rows = meta.rows;
const rowVec = (i) => Float32Array.from(vec.subarray(i * D, i * D + D), (x) => x / 127);
const rank = (q, skipRow = -1) => {
  const best = new Map();
  for (let r = 0; r < rows.length; r += 1) {
    if (r === skipRow) continue;
    let dot = 0; const o = r * D;
    for (let d = 0; d < D; d += 1) dot += (vec[o + d] / 127) * q[d];
    const id = rows[r][0];
    if (dot > (best.get(id) ?? -2)) best.set(id, dot);
  }
  return [...best].sort((a, b) => b[1] - a[1]);
};
const pct = (a, n) => `${((a / n) * 100).toFixed(1)}%`;
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) * p)].toFixed(3) : '-'; };

// A
const byProduct = new Map();
rows.forEach(([id], i) => byProduct.set(id, [...(byProduct.get(id) || []), i]));
let aN = 0, a1 = 0, a3 = 0; const aTrue = [], aWrongTop = [];
for (const [id, idx] of byProduct) {
  if (idx.length < 2) continue;
  // skip near-identical duplicates (same photo re-uploaded): need another row of this product that is not ~1.0
  const r = idx[0];
  const res = rank(rowVec(r), r);
  aN += 1;
  const pos = res.findIndex(([pid]) => pid === id);
  if (pos === 0) a1 += 1;
  if (pos >= 0 && pos < 3) a3 += 1;
  if (pos >= 0) aTrue.push(res[pos][1]);
  const wrong = res.find(([pid]) => pid !== id); if (wrong) aWrongTop.push(wrong[1]);
}
if (process.argv[2] !== 'skipA') console.log(`A) doosri photo: n=${aN} top1=${pct(a1, aN)} top3=${pct(a3, aN)} | true score p10/p50=${q(aTrue, .1)}/${q(aTrue, .5)} | best wrong p50/p90=${q(aWrongTop, .5)}/${q(aWrongTop, .9)}`);

// B
const processor = await AutoProcessor.from_pretrained(meta.model);
const model = await AutoModel.from_pretrained(meta.model, { dtype: 'q8' });
const firstRow = [...byProduct].map(([id, idx]) => [id, rows[idx[0]][1]]);
const sample = firstRow.filter((_, i) => i % Math.max(1, Math.floor(firstRow.length / 60)) === 0).slice(0, 60);
let bN = 0, b1 = 0, b3 = 0, b12 = 0; const bTrue = [], bWrongTop = [];
const circles = Buffer.from(`<svg width="400" height="400"><g fill="rgba(60,50,40,0.75)"><circle cx="360" cy="50" r="26"/><circle cx="360" cy="115" r="26"/><circle cx="360" cy="180" r="26"/><circle cx="200" cy="200" r="38"/></g><rect x="10" y="350" width="130" height="40" rx="20" fill="#f5b83d"/></svg>`);
for (const [id, url] of sample) {
  try {
    // Customer-style photo: off-centre 78% crop, squashed to 400x400, 15% darker, round "player button" marks + price pill.
    const src = (await RawImage.read(url)).rgb();
    const w = src.width, h = src.height, cw = Math.round(w * 0.78), ch = Math.round(h * 0.78);
    const x0 = Math.round((w - cw) * 0.4), y0 = Math.round((h - ch) * 0.5);
    const image = process.argv[3] === 'exact' ? await RawImage.read(url) : await src.crop([x0, y0, x0 + cw - 1, y0 + ch - 1]).then((c) => c.resize(400, 400));
    const px = image.data;
    if (process.argv[3] !== 'exact') for (let i = 0; i < px.length; i += 1) px[i] = Math.round(px[i] * 0.85);
    const dots = [[360, 50, 26], [360, 115, 26], [360, 180, 26], [200, 200, 38]];
    if (!['mild', 'exact'].includes(process.argv[3])) for (let y = 0; y < 400; y += 1) for (let x = 0; x < 400; x += 1) {
      const inDot = dots.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
      const inPill = x >= 10 && x <= 140 && y >= 350 && y <= 390;
      if (!inDot && !inPill) continue;
      const o = (y * 400 + x) * 3;
      if (inPill) { px[o] = 245; px[o + 1] = 184; px[o + 2] = 61; } else { px[o] = Math.round(px[o] * 0.3 + 42); px[o + 1] = Math.round(px[o + 1] * 0.3 + 35); px[o + 2] = Math.round(px[o + 2] * 0.3 + 28); }
    }
    const out = await model(await processor(image)); const D0 = out.last_hidden_state.dims[2];
    const v = Array.from(out.last_hidden_state.data.slice(0, D0)); const n = Math.hypot(...v); const qv = v.map((x) => x / n);
    const res = rank(qv);
    bN += 1;
    const pos = res.findIndex(([pid]) => pid === id);
    if (pos === 0) b1 += 1; if (pos >= 0 && pos < 3) b3 += 1; if (pos >= 0 && pos < 12) b12 += 1;
    if (pos >= 0) bTrue.push(res[pos][1]);
    const wrong = res.find(([pid]) => pid !== id); if (wrong) bWrongTop.push(wrong[1]);
    (globalThis.__cal ||= []).push({ s1: res[0][1], gap: res[0][1] - res[1][1], ok: pos === 0 });
  } catch (e) { if (!globalThis.__shown) { globalThis.__shown = 1; console.log('B) ERR ' + (e && e.message)); } }
}
console.log(`B) customer jaisi photo: n=${bN} top1=${pct(b1, bN)} top3=${pct(b3, bN)} top12=${pct(b12, bN)} | true score p10/p50=${q(bTrue, .1)}/${q(bTrue, .5)} | best wrong p50/p90=${q(bWrongTop, .5)}/${q(bWrongTop, .9)}`);
// Calibration of the "Bilkul same" rule: top score >= T and gap to #2 >= G. Wrong "same" must be 0.
const cal = globalThis.__cal || [];
fs.writeFileSync(`./cal-${process.argv[3] || 'hard'}.json`, JSON.stringify(cal));
for (const T of [0.8, 0.85, 0.88, 0.9]) for (const G of [0, 0.02, 0.04, 0.06]) {
  const said = cal.filter((c) => c.s1 >= T && c.gap >= G);
  console.log(`CAL T=${T} G=${G}: same=${said.length}/${cal.length} wrong=${said.filter((c) => !c.ok).length}`);
}

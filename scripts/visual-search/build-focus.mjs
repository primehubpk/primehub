// Finds where the product actually is in every catalogue photo (the "focus box"), so the player can zoom
// onto the bangles instead of showing empty studio background / bars. Photos themselves are NOT changed.
// Output: focus.json { "<imageUrl>": [x, y, w, h] } as fractions of the photo (0..1), 3 decimals.
// Usage: node build-focus.mjs <products-backup.json> <out.json>
import fs from 'node:fs';
import sharp from 'sharp';

const [backupPath, outPath] = process.argv.slice(2);
const rows = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
const urls = new Set();
for (const r of rows) {
  const p = r.payload || {};
  if (p.active === false || p.published === false) continue;
  [p.imageUrl, p.image, ...(Array.isArray(p.images) ? p.images : []), ...[...(p.variantMatrix || []), ...(p.variants || [])].map((v) => v && v.imageUrl)]
    .forEach((u) => { if (typeof u === 'string' && /^https:\/\//.test(u.trim())) urls.add(u.trim()); });
}

// Repaired photos the storefront preview shows instead of the stored ones (Nov 21 / Dec 15 repair manifests).
for (const extra of process.argv.slice(4)) {
  try { for (const item of JSON.parse(fs.readFileSync(extra, 'utf8'))) if (typeof item.newUrl === 'string' && /^https:\/\//.test(item.newUrl)) urls.add(item.newUrl); } catch { /* optional */ }
}

const N = 256;
/** Box around the strongest detail (edges of bangles/stones), ignoring soft backgrounds and stands. */
async function focusBox(buf) {
  const { data, info } = await sharp(buf).rotate().resize(N, N, { fit: 'fill' }).greyscale().blur(0.6).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  // Side fill that was made by stretching edge pixels sideways has no left-right change (gx ~ 0);
  // top/bottom fill stretched up-down has no up-down change (gy ~ 0). Real bangles have both.
  const col = new Float32Array(W), row = new Float32Array(H);
  for (let y = 2; y < H - 2; y += 1) for (let x = 2; x < W - 2; x += 1) {
    const i = y * W + x;
    const gx = Math.abs(data[i + 1] - data[i - 1]);
    const gy = Math.abs(data[i + W] - data[i - W]);
    col[x] += gx; row[y] += gy;
  }
  const span = (energy, n) => {
    const mid = Array.from(energy.slice(Math.floor(n * 0.25), Math.ceil(n * 0.75))).sort((a, b) => a - b);
    const ref = mid[Math.floor(mid.length / 2)] || 0;
    if (ref <= 0) return [0, n];
    const keep = (i) => energy[i] >= ref * 0.3;
    let a = 2; while (a < n - 2 && !keep(a)) a += 1;
    let b = n - 3; while (b > a && !keep(b)) b -= 1;
    return [a, b + 1];
  };
  let [x0, x1] = span(col, W);
  let [y0, y1] = span(row, H);
  if (x1 - x0 < 8 || y1 - y0 < 8) return null;
  // Small breathing room only, so blurred fill stays outside.
  const padX = (x1 - x0) * 0.03 + 2, padY = (y1 - y0) * 0.03 + 2;
  x0 = Math.max(0, x0 - padX); x1 = Math.min(W, x1 + padX); y0 = Math.max(0, y0 - padY); y1 = Math.min(H, y1 + padY);
  // Never zoom more than 2.5x (box at least 40% of each side) so photos stay sharp.
  const minSide = 0.4 * N;
  if (x1 - x0 < minSide) { const c = (x0 + x1) / 2; x0 = Math.max(0, Math.min(N - minSide, c - minSide / 2)); x1 = x0 + minSide; }
  if (y1 - y0 < minSide) { const c = (y0 + y1) / 2; y0 = Math.max(0, Math.min(N - minSide, c - minSide / 2)); y1 = y0 + minSide; }
  const r = (v) => Math.round((v / N) * 1000) / 1000;
  return [r(x0), r(y0), r(x1 - x0), r(y1 - y0)];
}

const out = {};
let done = 0, failed = 0;
const queue = [...urls];
async function worker() {
  for (let u = queue.shift(); u; u = queue.shift()) {
    try {
      const buf = Buffer.from(await (await fetch(u)).arrayBuffer());
      const box = await focusBox(buf);
      if (box) out[u] = box;
    } catch { failed += 1; }
    done += 1;
    if (done % 50 === 0) fs.writeFileSync(outPath + '.progress', `${done}/${urls.size} failed=${failed}`);
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
fs.writeFileSync(outPath, JSON.stringify(out));
fs.writeFileSync(outPath + '.progress', `DONE ${done}/${urls.size} failed=${failed} boxes=${Object.keys(out).length}`);
console.log(`DONE ${done}/${urls.size} failed=${failed} boxes=${Object.keys(out).length}`);

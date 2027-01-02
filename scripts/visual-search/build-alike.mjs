// Which designs look most like each other, from the ready-made numbers of their photos.
// Output: lib/alike.json { "ids": [...], "near": ["<two characters for each of the 20 nearest>", ...] }
// Usage: node scripts/visual-search/build-alike.mjs   (after build-index.mjs)
import fs from 'node:fs';

const NEAR = 20;
const { dims, rows } = JSON.parse(fs.readFileSync('public/visual-search/meta.json', 'utf8'));
const file = fs.readFileSync('public/visual-search/vectors.bin');
const vectors = new Int8Array(file.buffer, file.byteOffset, file.length);
const first = new Map();
rows.forEach(([id], row) => { if (!first.has(id)) first.set(id, row); });
const ids = [...first.keys()];
const code = (index) => index.toString(36).padStart(2, '0');
const unit = ids.map((id) => {
  const start = first.get(id) * dims, part = Array.from(vectors.subarray(start, start + dims));
  const length = Math.hypot(...part) || 1;
  return part.map((value) => value / length);
});
const near = unit.map((mine, at) => unit
  .map((other, index) => ({ index, score: index === at ? -2 : mine.reduce((sum, value, d) => sum + value * other[d], 0) }))
  .sort((a, b) => b.score - a.score).slice(0, NEAR).map((item) => code(item.index)).join(''));
fs.writeFileSync('lib/alike.json', JSON.stringify({ ids, near }));
console.log(ids.length, 'designs');

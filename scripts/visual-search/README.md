# Photo search + player photo framing

Two static files in `public/visual-search/` power the homepage:

| File | Used by | Built with |
| --- | --- | --- |
| `meta.json` + `vectors.bin` | Photo Search ("Photo se dhoondein") | `build-index.mjs` |
| `focus.json` | ShoppablePlayer (zooms into empty background, never cuts the product) | `build-focus.mjs` |

The browser engine is self-hosted (no CDN): `public/visual-search/lib/` (transformers.js 3.8.1 +
onnxruntime-web wasm) and the model in `public/visual-search/model/Xenova/dinov2-small/`.

## When to rebuild

After adding many new products. Nothing breaks if you don't:

- a photo missing from `focus.json` is shown whole in the player (contain + blurred fill), never cut;
- a product missing from the index simply can't be found by Photo Search yet.

## How (run outside the repo, e.g. in a scratch folder)

```bash
npm i --no-save @huggingface/transformers@3.8.1 sharp
# 1) photo search index (reads products with the service key, GET only; ~6 min for ~1,150 photos)
node build-index.mjs <repo>/.env.local ./index-out <repo>/scripts/glass-image-repair-20261121.json <repo>/scripts/catalog-image-repair-20261121.json
# 2) optional accuracy check (prints the "Bilkul same" calibration table)
node eval.mjs x hard
# 3) focus boxes (needs a products JSON export: [{ id, payload }])
node build-focus.mjs products.json ./focus.json <repo>/scripts/glass-image-repair-20261121.json <repo>/scripts/catalog-image-repair-20261121.json
```

Copy `index-out/meta.json`, `index-out/vectors.bin` and `focus.json` into `public/visual-search/`.

## "Bilkul same" rule (components/home/PhotoSearch.tsx)

Same = top score >= 0.85 AND at least 0.05 ahead of #2 (or >= 0.97, the same photo on two listings).
Dec 16 test, 60 customer-style photos: old rule 7 wrong "same", this rule 0 wrong; the right product was
in the top 3 for 98%.

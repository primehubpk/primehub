'use client';

/**
 * Photo search: the customer uploads/takes a bangle photo and we show the same or similar products.
 * Runs fully in the customer's browser: a small DINOv2 model (served from /visual-search/model)
 * turns the photo into a 384-number "fingerprint" that is compared with the prebuilt product index
 * (/visual-search/meta.json + vectors.bin). No AI key and no per-search cost.
 * Opened by the header camera button (window event "primehub:photo-search").
 */
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, MessageCircle, X } from 'lucide-react';
import { imageCandidatesOf, priceOf, titleOf, type Product } from '@/components/shop/ShopTypes';
import { useSettings } from '@/lib/useSettings';
import './photo-search.css';

// Served from our own site (no outside CDN), so the first search cannot fail on a blocked/slow CDN.
const TRANSFORMERS_URL = '/visual-search/lib/transformers.min.js';
const WASM_PATHS = { mjs: '/visual-search/lib/ort-wasm-simd-threaded.mjs', wasm: '/visual-search/lib/ort-wasm-simd-threaded.wasm' };
// DINOv2 tells near-identical bangles apart far better than CLIP (Dec 16 test: 92.5% vs 12.5% top-1).
const MODEL_ID = 'Xenova/dinov2-small';
// "Bilkul same" only when the top product is clearly ahead of every other product.
// Dec 16 calibration (60 customer-style photos, 1,154 indexed photos): old rule (>=0.88, or top >=0.8)
// called 7/60 wrong products "same"; score >=0.85 AND lead >=0.05 over #2 called 0/60 wrong.
const SAME_SCORE = 0.85;
const SAME_LEAD = 0.05;
// Same photo uploaded on two listings (score ~1.0 for both): both are genuinely the same item.
const IDENTICAL_SCORE = 0.97;
const SIMILAR_SCORE = 0.55;
const MAX_RESULTS = 12;

type Index = { dims: number; productIds: string[]; vectors: Int8Array };
type Match = { product: Product; score: number; image: string };
type Engine = { embed: (file: Blob) => Promise<Float32Array> };

let indexPromise: Promise<Index> | null = null;
let enginePromise: Promise<Engine> | null = null;

function loadIndex(): Promise<Index> {
  indexPromise ||= Promise.all([
    fetch('/visual-search/meta.json').then((r) => { if (!r.ok) throw new Error('index'); return r.json(); }),
    fetch('/visual-search/vectors.bin').then((r) => { if (!r.ok) throw new Error('index'); return r.arrayBuffer(); }),
  ]).then(([meta, buffer]) => ({
    dims: Number(meta.dims) || 512,
    productIds: (meta.rows as Array<[string, string]>).map((row) => row[0]),
    vectors: new Int8Array(buffer),
  })).catch((error) => { indexPromise = null; throw error; });
  return indexPromise;
}

function loadEngine(): Promise<Engine> {
  enginePromise ||= (async () => {
    // Absolute runtime URL so no bundler (webpack, OpenNext's esbuild) tries to resolve it at build time.
    const lib = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ `${window.location.origin}${TRANSFORMERS_URL}`);
    lib.env.allowRemoteModels = false;
    lib.env.allowLocalModels = true;
    lib.env.localModelPath = '/visual-search/model/';
    lib.env.backends.onnx.wasm.wasmPaths = WASM_PATHS;
    const processor = await lib.AutoProcessor.from_pretrained(MODEL_ID);
    const model = await lib.AutoModel.from_pretrained(MODEL_ID, { dtype: 'q8', device: 'wasm' });
    return {
      async embed(file: Blob) {
        const image = await lib.RawImage.fromBlob(file);
        const output = await model(await processor(image));
        const hidden = output.last_hidden_state;
        const vector = Float32Array.from((hidden.data as Float32Array).slice(0, hidden.dims[2])); // CLS token
        const norm = Math.hypot(...vector) || 1;
        return vector.map((value) => value / norm);
      },
    };
  })().catch((error) => { enginePromise = null; throw error; });
  return enginePromise;
}

/** Best cosine score per product (int8 rows were L2-normalised and scaled by 127). */
function rank(index: Index, query: Float32Array) {
  const best = new Map<string, number>();
  const { dims, vectors, productIds } = index;
  for (let row = 0; row < productIds.length; row += 1) {
    let dot = 0;
    const offset = row * dims;
    for (let d = 0; d < dims; d += 1) dot += vectors[offset + d] * query[d];
    const score = dot / 127;
    const id = productIds[row];
    if (score > (best.get(id) ?? -1)) best.set(id, score);
  }
  return Array.from(best, ([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score);
}

function waDigits(value: unknown) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.startsWith('0')) digits = `92${digits.slice(1)}`;
  return digits.length >= 11 ? digits : '923238878009';
}
const MAX_PHOTOS = 4;
type Query = { key: string; preview: string; status: 'waiting' | 'searching' | 'done' | 'error' | 'bad'; matches: Match[] };

export default function PhotoSearch({ products }: { products: Product[] }) {
  const [open, setOpen] = useState(false);
  const [queries, setQueries] = useState<Query[]>([]);
  const [active, setActive] = useState(0);
  const [modelState, setModelState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [note, setNote] = useState('');
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const { settings } = useSettings();
  const whatsapp = waDigits(settings?.contact?.whatsappNumber || settings?.whatsappNumber);

  useEffect(() => {
    // Start downloading everything as soon as the sheet opens, while the customer picks a photo.
    const onOpen = () => { setOpen(true); void loadIndex().catch(() => undefined); void loadEngine().catch(() => undefined); };
    window.addEventListener('primehub:photo-search', onOpen);
    const flagged = window as Window & { __phPhotoSearch?: boolean };
    flagged.__phPhotoSearch = true;
    // Opened from another page's header button (/?photo=1).
    if (new URLSearchParams(window.location.search).get('photo') === '1') onOpen();
    return () => { window.removeEventListener('primehub:photo-search', onOpen); flagged.__phPhotoSearch = false; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', onKey); };
  }, [open]);

  const update = (key: string, patch: Partial<Query>) => setQueries((current) => current.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const searchMany = useCallback(async (files: File[]) => {
    // Some Android galleries/WhatsApp hand over photos with an empty MIME type: accept those by extension.
    const images = files.filter((file) => file.type.startsWith('image/') || (!file.type && /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.name))).slice(0, MAX_PHOTOS);
    if (!images.length) { setNote('Sirf photos (images) chunein.'); return; }
    setNote(files.length > MAX_PHOTOS ? `Ek waqt mein ${MAX_PHOTOS} photos tak, pehli ${MAX_PHOTOS} li gayi hain.` : '');
    const batch: Query[] = images.map((file, i) => ({ key: `${Date.now()}-${i}`, preview: URL.createObjectURL(file), status: 'waiting', matches: [] }));
    setQueries((current) => { current.forEach((item) => URL.revokeObjectURL(item.preview)); return batch; });
    setActive(0);
    let engine!: Engine; let index!: Index;
    try {
      setModelState((state) => (state === 'ready' ? state : 'loading'));
      // Weak mobile networks: retry quietly up to 3 times before showing an error.
      for (let attempt = 1; ; attempt += 1) {
        try { [engine, index] = await Promise.all([loadEngine(), loadIndex()]); break; } catch (error) {
          if (attempt >= 3) throw error;
          await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
        }
      }
      setModelState('ready');
    } catch {
      setModelState('error');
      batch.forEach((item) => update(item.key, { status: 'error' }));
      return;
    }
    const byId = new Map(products.map((product) => [String(product.id), product]));
    for (let i = 0; i < batch.length; i += 1) {
      update(batch[i].key, { status: 'searching' });
      try {
        const query = await engine.embed(images[i]);
        const found: Match[] = [];
        for (const { id, score } of rank(index, query)) {
          if (score < SIMILAR_SCORE || found.length >= MAX_RESULTS) break;
          const product = byId.get(id);
          if (!product || product.active === false) continue;
          found.push({ product, score, image: imageCandidatesOf(product)[0] || '' });
        }
        update(batch[i].key, { status: 'done', matches: found });
      } catch {
        // The engine is loaded at this point, so a failure here means this file could not be read as a photo.
        update(batch[i].key, { status: 'bad' });
      }
    }
  }, [products]);

  function onFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length) void searchMany(files);
  }

  if (!open) return null;
  const current = queries[Math.min(active, Math.max(0, queries.length - 1))];
  const matches = current?.matches || [];
  const top = matches[0]?.score ?? 0;
  const second = matches[1]?.score ?? 0;
  const isSame = (item: Match, position: number) => (top >= IDENTICAL_SCORE
    ? item.score >= top - 0.01
    : position === 0 && item.score >= SAME_SCORE && item.score - second >= SAME_LEAD);
  const same = matches.filter(isSame);
  const similar = matches.filter((item, position) => !isSame(item, position));
  const statusText = !current ? '' : current.status === 'bad'
    ? 'Ye photo khul nahi saki. Koi doosri photo ya screenshot try karein.'
    : current.status === 'error'
    ? 'Photo search abhi load nahi ho saka. Internet check kar ke dobara koshish karein.'
    : current.status !== 'done'
      ? (modelState === 'loading' ? 'Pehli dafa thora waqt lagta hai...' : 'Milte julte products dhoond rahe hain...')
      : matches.length ? `${matches.length} products mile` : 'Is jaisa product abhi nahi mila';

  return (
    <div className="ph-photo" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section className="ph-photo__sheet" role="dialog" aria-modal="true" aria-label="Photo se dhoondein">
        <header className="ph-photo__head">
          <div>
            <strong>Photo se dhoondein</strong>
            <small>Apni pasand ki bangles ki photo dalein (ek saath {MAX_PHOTOS} tak), hum same ya milti julti dikhayenge</small>
          </div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Band karein"><X size={18} /></button>
        </header>

        <div className="ph-photo__pick">
          <button type="button" onClick={() => cameraRef.current?.click()}><Camera size={18} /> Camera se photo</button>
          <button type="button" onClick={() => galleryRef.current?.click()}><ImagePlus size={18} /> Gallery se photos</button>
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onFiles} />
          <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onFiles} />
        </div>
        {note ? <p className="ph-photo__hint">{note}</p> : null}

        {queries.length ? (
          <>
            {queries.length > 1 ? (
              <div className="ph-photo__tabs" role="tablist" aria-label="Aap ki photos">
                {queries.map((item, i) => (
                  <button key={item.key} type="button" role="tab" aria-selected={i === active} onClick={() => setActive(i)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.preview} alt={`Photo ${i + 1}`} />
                    <span>{item.status === 'done' ? `${item.matches.length} mile` : item.status === 'error' || item.status === 'bad' ? 'Masla' : '...'}</span>
                  </button>
                ))}
              </div>
            ) : null}
            <div className="ph-photo__query">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {current ? <img src={current.preview} alt="Aap ki photo" /> : null}
              <p>{current && current.status !== 'done' && current.status !== 'error' && current.status !== 'bad' ? <Loader2 size={14} className="ph-photo__spin" /> : null} {statusText}</p>
            </div>
          </>
        ) : (
          <p className="ph-photo__hint">Behtar result ke liye bangles ki saaf, roshni wali photo lein. Screenshot bhi chalega.</p>
        )}

        {same.length ? <h3 className="ph-photo__group">Bilkul yehi / same design</h3> : null}
        <div className="ph-photo__grid">
          {same.map((item) => <ResultCard key={item.product.id} item={item} tag="Same" />)}
        </div>
        {similar.length ? <h3 className="ph-photo__group">Milte julte designs</h3> : null}
        <div className="ph-photo__grid">
          {similar.map((item) => <ResultCard key={item.product.id} item={item} tag="Milta julta" />)}
        </div>

        {current?.status === 'done' ? (
          <a className="ph-photo__wa" href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Assalam o Alaikum! Mujhe is design ki bangles chahiye, main photo bhej raha/rahi hoon.')}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={16} /> {same.length ? 'Kuch aur poochna hai? WhatsApp karein' : 'Exact nahi mila? Photo WhatsApp pe bhejein'}
          </a>
        ) : null}
      </section>
    </div>
  );
}

/** Homepage call-to-action that explains photo search; results only appear after the customer adds a photo. */
export function PhotoSearchBanner() {
  return (
    <section className="ph-photo-banner" aria-label="Photo se bangles dhoondein">
      <div className="ph-photo-banner__icon" aria-hidden="true"><Camera size={26} /></div>
      <div className="ph-photo-banner__text">
        <strong>Pasand ki bangles ki photo hai?</strong>
        <span>Photo ya screenshot dalein, hum same ya milte julte designs dhoond denge. Ek saath {MAX_PHOTOS} photos.</span>
      </div>
      <button type="button" onClick={() => window.dispatchEvent(new Event('primehub:photo-search'))}>
        <ImagePlus size={17} /> Photo se dhoondein
      </button>
    </section>
  );
}

function ResultCard({ item, tag }: { item: Match; tag: string }) {
  const price = priceOf(item.product);
  return (
    <Link href={`/product/${encodeURIComponent(String(item.product.id))}`} prefetch={false} className="ph-photo__card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {item.image ? <img src={item.image} alt={titleOf(item.product)} loading="lazy" /> : <span className="ph-photo__noimg" />}
      <em data-same={tag === 'Same' ? 'true' : 'false'}>{tag} · {Math.round(item.score * 100)}%</em>
      <b>{titleOf(item.product)}</b>
      {price > 0 ? <span>Rs. {Math.round(price).toLocaleString('en-PK')}</span> : null}
    </Link>
  );
}

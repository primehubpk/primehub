'use client';
import Image from '@/components/StorefrontSourceImage';

import { useEffect, useMemo, useState } from 'react';
import { Bot, Check, ChevronRight, Minus, Pencil, Plus, ShoppingCart, Sparkles, X, Zap } from 'lucide-react';
import type { MarkedProductImage, ProductVariantRow, ProductVariantSelection } from '@/lib/types';
import MarkedPhotoEditor from '@/components/product-detail/MarkedPhotoEditor';
import { normalizeProductVariants, type VariantModalProduct } from '@/lib/cartStore';
import { normalizeImageUrl } from '@/lib/imageUrl';
import { money, titleOf } from './ProductDetailTypes';
import { requestSalarProductHelp } from '@/lib/salar/clientProductHelp';

type Props = {
  product: VariantModalProduct;
  rows: ProductVariantRow[];
  open: boolean;
  mode: 'cart' | 'buy';
  quantity: number;
  currentPrice: number;
  originalPrice: number;
  preferredImage?: string;
  preferredSize?: string;
  preferredColor?: string;
  onClose: () => void;
  onConfirm: (selection: ProductVariantSelection, quantity: number, markedImages?: MarkedProductImage[]) => void;
};

const warmedImages = new Map<string, HTMLImageElement>();
const warmingImages = new Map<string, Promise<void>>();
const readyImages = new Set<string>();

function stockOf(row?: ProductVariantRow) {
  return Math.max(0, Number(row?.stock ?? 0));
}

function normalize(value: unknown) {
  return String(value ?? '').trim().toLowerCase();
}

function imageValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object' && 'url' in value) {
    const url = (value as { url?: unknown }).url;
    return typeof url === 'string' ? url : '';
  }
  return '';
}

function safeImage(value: unknown): string {
  return normalizeImageUrl(imageValue(value));
}

function warmImage(src: string): Promise<void> {
  if (!src || typeof window === 'undefined') return Promise.resolve();
  if (readyImages.has(src)) return Promise.resolve();

  const existing = warmingImages.get(src);
  if (existing) return existing;

  const image = new window.Image();
  image.decoding = 'async';
  image.fetchPriority = 'high';

  const promise = new Promise<void>((resolve) => {
    let settled = false;
    const finish = (ready: boolean) => {
      if (settled) return;
      settled = true;
      if (ready) readyImages.add(src);
      resolve();
    };
    const decodeLoadedImage = () => {
      if (settled) return;
      if (typeof image.decode === 'function') {
        void image.decode().then(() => finish(true)).catch(() => finish(image.naturalWidth > 0));
      } else {
        finish(image.naturalWidth > 0);
      }
    };

    image.onload = decodeLoadedImage;
    image.onerror = () => finish(false);
    image.src = src;

    if (image.complete && image.naturalWidth > 0) decodeLoadedImage();
  });

  warmedImages.set(src, image);
  warmingImages.set(src, promise);
  return promise;
}

export default function VariantSelectorBottomSheet({
  product,
  rows,
  open,
  mode,
  quantity,
  currentPrice,
  originalPrice,
  preferredImage,
  preferredSize,
  preferredColor,
  onClose,
  onConfirm,
}: Props) {
  const normalized = useMemo(() => normalizeProductVariants(product), [product]);
  const effectiveRows = useMemo(() => {
    if (normalized.rows.length) return normalized.rows;
    return rows;
  }, [normalized.rows, rows]);

  const colors = normalized.colors;
  const sizes = normalized.sizes;
  const colorNames = useMemo(() => colors.map((item) => item.name), [colors]);
  const fallbackImage = useMemo(
    () =>
      safeImage(preferredImage) ||
      safeImage(product.images?.[0]) ||
      safeImage(product.imageUrl) ||
      safeImage(product.image),
    [preferredImage, product.images, product.imageUrl, product.image],
  );

  const imageForColor = useMemo(() => {
    const map = new Map<string, string>();
    colors.forEach((item) => {
      const fromColor = safeImage(item.imageUrl);
      const fromAvailableRow = safeImage(
        effectiveRows.find(
          (row) =>
            normalize(row.color) === normalize(item.name) &&
            stockOf(row) > 0 &&
            safeImage(row.imageUrl),
        )?.imageUrl,
      );
      const fromAnyRow = safeImage(
        effectiveRows.find(
          (row) => normalize(row.color) === normalize(item.name) && safeImage(row.imageUrl),
        )?.imageUrl,
      );
      map.set(normalize(item.name), fromColor || fromAvailableRow || fromAnyRow || fallbackImage);
    });
    return map;
  }, [colors, effectiveRows, fallbackImage]);

  const preloadImages = useMemo(() => {
    const urls = [
      fallbackImage,
      ...Array.from(imageForColor.values()),
      ...effectiveRows.map((row) => safeImage(row.imageUrl)),
    ].filter(Boolean);
    return Array.from(new Set(urls));
  }, [effectiveRows, fallbackImage, imageForColor]);

  const [, setImageReadyVersion] = useState(0);
  const [salarIconUrl, setSalarIconUrl] = useState('');
  const [salarEnabledForProduct, setSalarEnabledForProduct] = useState('');

  useEffect(() => {
    let active = true;
    preloadImages.forEach((src) => {
      void warmImage(src).then(() => {
        if (active && readyImages.has(src)) {
          setImageReadyVersion((value) => value + 1);
        }
      });
    });
    return () => {
      active = false;
    };
  }, [preloadImages]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetch('/api/salar/chat', { cache: 'no-store' })
      .then((response) => response.json().catch(() => null))
      .then((result) => {
        if (!active) return;
        const enabled = result?.success === true && result?.settings?.enabled === true;
        setSalarEnabledForProduct(enabled ? product.id : '');
        const icon = enabled ? String(result?.settings?.iconUrl || '').trim() : '';
        setSalarIconUrl(icon);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [open, product.id]);

  const displayReadyImage = (target: string) => {
    if (!target) return fallbackImage;
    if (target === fallbackImage || readyImages.has(target)) return target;
    return fallbackImage || target;
  };

  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(Math.max(1, quantity));
  const [markEditorOpen, setMarkEditorOpen] = useState(false);
  const [markedImages, setMarkedImages] = useState<MarkedProductImage[]>([]);
  const markableImages = useMemo(() => {
    const candidates: unknown[] = [
      ...(Array.isArray(product.images) ? product.images : []),
      ...(Array.isArray((product as any).galleryImages) ? (product as any).galleryImages : []),
      product.imageUrl, product.image,
      ...colors.map((item) => item.imageUrl),
      ...effectiveRows.map((row) => row.imageUrl),
      ...Object.values(product.colorImages || {}),
      fallbackImage,
    ];
    return Array.from(new Set(candidates.map(safeImage).filter(Boolean))).slice(0, 12);
  }, [product, colors, effectiveRows, fallbackImage]);

  useEffect(() => {
    if (open) { setMarkedImages([]); setMarkEditorOpen(false); }
  }, [open, product.id]);

  useEffect(() => {
    if (!open) return;
    // A design/size the customer already picked (e.g. in the home player) opens pre-selected.
    const inStock = effectiveRows.filter(row => stockOf(row) > 0);
    const preferred = (preferredColor && preferredSize ? inStock.find(row => normalize(row.color) === normalize(preferredColor) && normalize(row.size) === normalize(preferredSize)) : undefined)
      || (preferredColor ? inStock.find(row => normalize(row.color) === normalize(preferredColor)) : undefined)
      || (preferredSize ? inStock.find(row => normalize(row.size) === normalize(preferredSize)) : undefined);
    setColor(preferred?.color || colorNames[0] || effectiveRows[0]?.color || '');
    setSize(preferred?.size || sizes[0] || effectiveRows[0]?.size || '');
    setQty(Math.max(1, quantity));
  }, [open, product.id, colorNames, sizes, effectiveRows, quantity, preferredSize, preferredColor]);

  const selected = useMemo(
    () => effectiveRows.find(
      (row) =>
        (!color || normalize(row.color) === normalize(color)) &&
        (!size || normalize(row.size) === normalize(size)),
    ),
    [effectiveRows, color, size],
  );

  const selectedColor = colors.find((item) => normalize(item.name) === normalize(color));
  const colorRows = useMemo(
    () => effectiveRows.filter((row) => normalize(row.color) === normalize(color)),
    [effectiveRows, color],
  );
  const stock = stockOf(selected);
  const selectedPrice = Number(selected?.price ?? currentPrice) || currentPrice;
  const hasActiveDeal = currentPrice > 0 && selectedPrice > currentPrice;
  const displayPrice = hasActiveDeal ? currentPrice : selectedPrice;
  const selectedImage =
    safeImage(selected?.imageUrl) ||
    safeImage(colorRows.find((row) => stockOf(row) > 0 && safeImage(row.imageUrl))?.imageUrl) ||
    safeImage(selectedColor?.imageUrl) ||
    imageForColor.get(normalize(color)) ||
    fallbackImage;
  const visibleSelectedImage = displayReadyImage(selectedImage);
  const bogo = (product.bogoOffer as { enabled?: boolean; unitsPerOffer?: number } | undefined)?.enabled === true && (product.bogoOffer as { unitsPerOffer?: number }).unitsPerOffer === 2;
  const valid = Boolean(selected && stock > 0 && displayPrice > 0);
  const safeQty = Math.min(Math.max(1, qty), Math.max(1, stock));

  function askSalarAboutCurrentVariant() {
    if (typeof window === 'undefined') return;
    const productId = String(product.id || '').trim();
    const title = titleOf(product as any);
    if (!productId || !title) return;

    const context = {
      productId,
      title,
      path: window.location.href,
      imageUrl: visibleSelectedImage || fallbackImage || '',
      price: displayPrice,
      originalPrice,
      stock,
      category: String((product as any).category || ''),
      color: color || undefined,
      size: size || undefined,
      source: 'variant-selector' as const,
    };

    onClose();
    window.setTimeout(() => requestSalarProductHelp(context), 0);
  }

  if (!open) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 h-14 w-14 overflow-hidden opacity-0"
      >
        {preloadImages.map((src) => (
          <img
            key={src}
            src={src}
            alt=""
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="h-14 w-14 object-cover"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end justify-center bg-black/45 backdrop-blur-sm transition-opacity duration-300"
      role="dialog"
      aria-modal="true"
      aria-label="Choose product options"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="w-full max-w-2xl animate-in slide-in-from-bottom duration-300 rounded-t-[28px] bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
        <div className="mx-auto my-2 h-1.5 w-12 rounded-full bg-black/20" />

        <div className="flex items-center gap-3 border-b border-black/7 pb-4">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#F4F4F1]">
            {visibleSelectedImage ? (
              <Image fill unoptimized
                src={visibleSelectedImage}
                alt=""
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="h-full w-full object-contain"
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-black">{titleOf(product as any)}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {hasActiveDeal && originalPrice > selectedPrice ? <span className="text-[10px] font-bold text-black/30 line-through">{money(originalPrice)}</span> : null}
              {hasActiveDeal ? <span className="text-[10px] font-bold text-black/35 line-through">{money(selectedPrice)}</span> : null}
              <p className="text-sm font-black text-[#E1352B]">{money(displayPrice)}</p>
              {!hasActiveDeal && originalPrice > selectedPrice ? <span className="text-[10px] font-bold text-black/30 line-through">{money(originalPrice)}</span> : null}
            </div>
          </div>
          <button type="button" onClick={onClose} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/5" aria-label="Close"><X size={17} /></button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-4 pr-1">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-black/45">Color</p>
              <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
                <span className="truncate text-[9px] font-bold text-black/30">{color || 'Choose one'}</span>
                {salarEnabledForProduct === product.id ? (
                  <button
                    type="button"
                    onClick={askSalarAboutCurrentVariant}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#FFF1D6] px-2.5 py-1.5 text-[8px] font-black text-[#7A5100] shadow-sm ring-1 ring-[#E9C677]/60"
                    aria-label="Ask Salar about this product option"
                  >
                    <span className="flex h-5 w-5 items-center justify-center overflow-hidden rounded-full bg-[#FFB020] text-[#14140F]">
                      {salarIconUrl ? <img src={salarIconUrl} alt="" className="h-full w-full object-contain" /> : <Bot size={11} />}
                    </span>
                    Need help?
                  </button>
                ) : null}
              </div>
            </div>

            {markableImages.length > 0 ? (
              <button
                type="button"
                onClick={() => setMarkEditorOpen(true)}
                aria-label="Open photo editor to mark your favourite colours and attach saved photos to your order"
                className="group mt-3 flex w-full touch-manipulation items-center gap-3 rounded-2xl border border-[#B8DED1] bg-[linear-gradient(115deg,#E8F6F0_0%,#FDFCF9_70%,#FFF0D1_100%)] px-3 py-3.5 text-left shadow-[0_5px_18px_rgba(15,106,95,0.09)] transition-all hover:border-[#0F6A5F]/40 active:scale-[0.99]"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F6A5F] text-white shadow-[0_4px_12px_rgba(15,106,95,0.22)]">
                  <Pencil size={19} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[12px] font-black leading-4 text-[#124F46]">Edit & mark your favourite colours</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[8px] font-extrabold text-[#A56A0A] ring-1 ring-[#EBD9B3]">
                      <Sparkles size={10} aria-hidden="true" />
                      {markedImages.length ? `${markedImages.length} SAVED` : 'YOUR CHOICE'}
                    </span>
                  </span>
                  <span className="mt-1 block text-[10px] font-semibold leading-[1.55] text-[#31534C]">
                    Tap a photo, circle the colours you want & save. Your marked photos will automatically attach to your cart and order.
                  </span>
                </span>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0F6A5F] shadow-sm transition-transform group-hover:translate-x-0.5">
                  <ChevronRight size={19} aria-hidden="true" />
                </span>
              </button>
            ) : null}

            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {colors.map((item) => {
                const active = normalize(item.name) === normalize(color);
                const available = effectiveRows.some(
                  (row) => normalize(row.color) === normalize(item.name) && stockOf(row) > 0,
                );
                const itemImage = imageForColor.get(normalize(item.name)) || fallbackImage;
                const visibleItemImage = displayReadyImage(itemImage);

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setColor(item.name);
                      const currentSizeAvailable = effectiveRows.some(
                        (row) => normalize(row.color) === normalize(item.name) && normalize(row.size) === normalize(size) && stockOf(row) > 0,
                      );
                      if (!currentSizeAvailable) {
                        const firstAvailableSize = effectiveRows.find(
                          (row) => normalize(row.color) === normalize(item.name) && stockOf(row) > 0,
                        )?.size;
                        if (firstAvailableSize) setSize(String(firstAvailableSize).trim());
                      }
                    }}
                    disabled={!available}
                    className={`flex min-h-16 items-center gap-2 rounded-2xl border px-2.5 py-2 text-left transition-all duration-200 ${active ? 'border-[#0F6A5F] bg-[#0F6A5F]/[0.06] text-[#0F6A5F] ring-2 ring-[#0F6A5F] ring-offset-2' : 'border-black/10 bg-white text-black/70'} disabled:cursor-not-allowed disabled:opacity-30`}
                  >
                    <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#F4F4F1]">
                      {visibleItemImage ? (
                        <Image fill unoptimized
                          src={visibleItemImage}
                          alt=""
                          loading="eager"
                          decoding="async"
                          fetchPriority="high"
                          className="h-full w-full object-contain"
                        />
                      ) : <span className="block h-full w-full bg-black/10" />}
                    </span>
                    <span className="min-w-0 truncate text-xs font-black">{item.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {markedImages.length > 0 ? (
            <div className="mt-3 rounded-xl bg-[#EAF7F3] px-3 py-2 text-[10px] font-bold text-[#0F6A5F]">
              <Check size={13} className="mr-1 inline"/> {markedImages.length} marked photo{markedImages.length === 1 ? '' : 's'} saved. They will appear in your cart and order.
            </div>
          ) : null}

          <div className="mt-5 border-t border-black/7 pt-4">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-black/45">Size</p>
              <span className="text-[9px] font-bold text-black/30">{sizes.length} option{sizes.length === 1 ? '' : 's'}</span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {sizes.map((item) => {
                const active = normalize(item) === normalize(size);
                const available = effectiveRows.some(
                  (row) => normalize(row.size) === normalize(item) && (!color || normalize(row.color) === normalize(color)) && stockOf(row) > 0,
                );

                return (
                  <button key={item} type="button" onClick={() => setSize(item)} disabled={!available} className={`min-w-16 rounded-2xl border px-4 py-3 text-xs font-black transition-all duration-200 ${active ? 'border-[#14140F] bg-[#14140F] text-white' : 'border-black/10 bg-white text-black/65'} disabled:cursor-not-allowed disabled:opacity-30`}>
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`mt-5 rounded-2xl border p-3 ${stock > 0 ? 'border-[#0F6A5F]/10 bg-[#0F6A5F]/[0.06]' : 'border-[#E1352B]/10 bg-[#E1352B]/[0.06]'}`}>
            <div className="flex items-center justify-between gap-3">
              <span className={`text-xs font-black ${stock > 0 ? 'text-[#0F6A5F]' : 'text-[#E1352B]'}`}>
                {selected ? stock > 0 ? `✓ In stock — ${stock} ${bogo ? 'offer packs' : 'available'}` : 'Out of stock' : 'Select an available option'}
              </span>
              {selected && stock > 0 ? <span className={`text-[10px] font-bold ${hasActiveDeal ? 'text-[#E1352B]' : 'text-black/35'}`}>{money(displayPrice)} {bogo ? 'per offer (1 + 1)' : 'each'}</span> : null}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between rounded-2xl border border-black/8 p-2">
            <span className="pl-2 text-[10px] font-black uppercase tracking-wider text-black/40">{bogo ? 'Offer packs (1 + 1)' : 'Quantity'}</span>
            <div className="flex items-center rounded-xl bg-[#F4F4F1]">
              <button type="button" onClick={() => setQty((value) => Math.max(1, value - 1))} className="flex h-10 w-10 items-center justify-center rounded-xl" aria-label="Decrease quantity"><Minus size={14} /></button>
              <span className="w-8 text-center text-xs font-black">{safeQty}</span>
              <button type="button" onClick={() => setQty((value) => Math.min(stock, value + 1))} disabled={!stock || safeQty >= stock} className="flex h-10 w-10 items-center justify-center rounded-xl disabled:opacity-30" aria-label="Increase quantity"><Plus size={14} /></button>
            </div>
          </div>
        </div>

        <button type="button" disabled={!valid} onClick={() => onConfirm({ color: color || undefined, size: size || undefined }, safeQty, markedImages)} className={`flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl py-4 text-xs font-black text-white shadow-lg transition-all disabled:cursor-not-allowed disabled:opacity-40 ${mode === 'buy' ? 'bg-[#E1352B]' : 'bg-[#14140F]'}`}>
          {mode === 'buy' ? <Zap size={17} fill="currentColor" /> : <ShoppingCart size={17} />}
          {bogo ? `${mode === 'buy' ? 'Checkout' : 'Add offer'} · ${safeQty} paid + ${safeQty} free` : mode === 'buy' ? 'Buy Now / Proceed to Checkout' : 'Add to Cart'}
        </button>
        {markEditorOpen ? (
          <MarkedPhotoEditor
            productId={String(product.id)}
            images={markableImages}
            markedImages={markedImages}
            onSaved={(image) => setMarkedImages((current) => [...current.filter((item) => item.originalUrl !== image.originalUrl), image])}
            onClose={() => setMarkEditorOpen(false)}
          />
        ) : null}
      </section>
    </div>
  );
}

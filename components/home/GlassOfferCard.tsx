'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Image from '@/components/StorefrontSourceImage';
import Link from 'next/link';
import { Minus, Plus, ShoppingCart, Tag } from 'lucide-react';
import { isDirectStorefrontImage, normalizeImageUrl } from '@/lib/imageUrl';
import { normalizeProductVariants, useCartStore } from '@/lib/cartStore';
import { getVerifiedDealProduct } from '@/lib/verifiedDealProduct';
import { imageOf, type Product } from '@/components/shop/ShopTypes';
import { MAX_MEGA_CART_QUANTITY, prepareMegaCartItem } from '@/lib/megaDealCart';
import { megaImageNeedsTrim, megaImageNeedsWideBackdrop, megaImageTrimStyle } from '@/lib/megaImagePresentation';
import type { GlassOfferDisplay } from '@/lib/glassOffers';
import { cardSizeDescription } from '@/lib/cardSizeLabels';
import './glass-offers.css';
import { HomeProductEditButton } from '@/components/home/HomeProductEditProvider';

const money = (price: number) => 'Rs. ' + price.toLocaleString('en-PK');

type CardOptions = { designs: Array<{ name: string; imageUrl: string }>; sizes: string[] };
const PLACEHOLDER_OPTION = /^(as shown|standard|default|same as picture|same as photo)$/i;
// One read per product, shared by the card and its marquee copy.
const optionsCache = new Map<string, Promise<CardOptions | null>>();
function loadCardOptions(productId: string): Promise<CardOptions | null> {
  if (!optionsCache.has(productId)) {
    optionsCache.set(productId, fetch(`/api/storefront/read?type=product&id=${encodeURIComponent(productId)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const full = data?.product;
        if (!full) return null;
        const normalized = normalizeProductVariants(full);
        if (!normalized.hasVariants) return null;
        const rows = normalized.rows.filter((row) => Number(row.stock ?? 0) > 0);
        const designs = normalized.colors
          .filter((item) => rows.some((row) => row.color === item.name))
          .map((item) => ({ name: item.name, imageUrl: item.imageUrl || rows.find((row) => row.color === item.name && row.imageUrl)?.imageUrl || '' }));
        const sizes = normalized.sizes.filter((size) => rows.some((row) => row.size === size) && !PLACEHOLDER_OPTION.test(size.trim()));
        return {
          designs: designs.length > 1 || (designs.length === 1 && !PLACEHOLDER_OPTION.test(designs[0].name.trim())) ? designs : [],
          sizes,
        };
      })
      .catch(() => { optionsCache.delete(productId); return null; }));
  }
  return optionsCache.get(productId)!;
}

export default function GlassOfferCard({
  offer,
  compact = false,
  clone = false,
  recommendation = false,
}: {
  offer: GlassOfferDisplay;
  compact?: boolean;
  clone?: boolean;
  recommendation?: boolean;
}) {
  const { product, price, referencePrice, savingPercent } = offer;
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const [selectedSize, setSelectedSize] = useState('');
  const [sizeDetailsOpen, setSizeDetailsOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');
  const [colors, setColors] = useState<string[]>([]);
  const [freshSizes, setFreshSizes] = useState<string[] | null>(null);
  const [quantity, setQuantity] = useState(1);
  const adding = useRef(false);
  const quantityId = useId();
  const addItem = useCartStore((state) => state.addItem);
  const title = String(product.title || 'Bangles deal');
  const gallery = Array.isArray(product.images) ? product.images : [];
  const cover = gallery[0];
  const image = normalizeImageUrl(String(product.imageUrl || product.image || (typeof cover === 'string' ? cover : (cover as { url?: string } | undefined)?.url || '') || ''));
  const trimImage = megaImageNeedsTrim(product.id, image);
  const wideRecommendationImage = recommendation && !trimImage && megaImageNeedsWideBackdrop(product.id, image);

  // Designs and sizes come from the full product, read once when the card scrolls into view.
  const cardRef = useRef<HTMLElement>(null);
  const [options, setOptions] = useState<CardOptions | null>(null);
  useEffect(() => {
    const node = cardRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    let cancelled = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void loadCardOptions(String(product.id)).then((value) => { if (!cancelled) setOptions(value); });
    }, { rootMargin: '200px' });
    observer.observe(node);
    return () => { cancelled = true; observer.disconnect(); };
  }, [product.id]);
  const designs = options?.designs || [];
  useEffect(() => {
    if (options?.designs.length === 1) setSelectedColor(options.designs[0].name);
  }, [options]);
  const designImage = designs.find((item) => item.name === selectedColor)?.imageUrl || '';
  const shownImage = designImage ? normalizeImageUrl(designImage) : image;

  const sizes = freshSizes ?? (options?.sizes.length ? options.sizes : (Array.isArray(product.availableSizes) ? product.availableSizes.filter((size): size is string => typeof size === 'string' && Boolean(size.trim())) : []));
  const isPack = (size: string) => /dozen|packs?\b|sets?\b|pairs?\b|pcs|pieces?|box/i.test(size);
  const sizeLabel = (size: string) => {
    if (!isPack(size)) return size.match(/^\d+(?:\.\d+)?/)?.[0] || size;
    const amounts = size.match(/\d+(?:\.\d+)?\s*(?:dozen|packs?|sets?|pairs?|pcs|pieces?|boxe?s?)\b/gi);
    return amounts?.length ? amounts[amounts.length - 1] : size.split(/\s+[—–-]\s+|\s*\(/)[0].slice(0, 20);
  };

  function chooseSize(size: string) {
    setSelectedSize(size);
    // Keep a design the customer already chose from the design chips.
    if (!designs.length) { setSelectedColor(''); setColors([]); }
    setAdded(false);
    setError('');
  }

  async function addSelected() {
    if (adding.current) return;
    if (designs.length > 1 && !selectedColor) {
      setError('Please choose a design.');
      return;
    }
    if (sizes.length && !selectedSize) {
      setError('Please choose a size.');
      return;
    }
    adding.current = true;
    setChecking(true);
    setAdded(false);
    setError('');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const fresh = await Promise.race([
        getVerifiedDealProduct(product.id),
        new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Connection is slow. Please retry adding to cart.')), 12000); }),
      ]) as Product;
      const freshImage = imageOf(fresh) || image;
      const rows = normalizeProductVariants(fresh).rows;
      const available = rows.filter(row => Number(row.stock) > 0);
      setFreshSizes([...new Set(available.map(row => String(row.size || 'Standard')))]);
      const prepared = prepareMegaCartItem({ ...fresh, imageUrl: freshImage }, rows, selectedSize, selectedColor, useCartStore.getState().items, quantity);
      if (!prepared.item) {
        setColors(prepared.colors);
        setError('Please choose a colour below, then add to cart.');
        return;
      }
      for (let count = 0; count < quantity; count += 1) addItem(prepared.item);
      setAdded(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Product options are unavailable. Please retry.');
    } finally {
      clearTimeout(timer);
      adding.current = false;
      setChecking(false);
    }
  }

  return (
    <article ref={cardRef} data-product-id={product.id} data-price={price} data-mega-recommendation={recommendation || undefined} aria-hidden={clone || undefined} className={`glass-offer-card relative${compact ? ' glass-offer-card--compact' : ''}${recommendation ? ' glass-offer-card--recommendation' : ''}${wideRecommendationImage ? ' glass-offer-card--wide' : ''}`}>
      <HomeProductEditButton product={product} clone={clone} />
      <Link href={`/product/${encodeURIComponent(product.id)}`} prefetch={false} tabIndex={clone ? -1 : undefined}
        className="glass-offer-card__link" aria-label={`View ${title}, ${money(price)}`}>
        <div className={wideRecommendationImage ? 'glass-offer-card__image glass-offer-card__image--wide' : 'glass-offer-card__image'}>
          {image ? <>
            {/* One complete image fills its own landscape frame; no duplicate backdrop. */}
            <div className={recommendation && trimImage ? 'glass-offer-card__trimmed-preview' : 'absolute inset-0'}><Image src={shownImage} alt={title} fill unoptimized={isDirectStorefrontImage(shownImage)} sizes={wideRecommendationImage ? '(max-width: 640px) 82vw, 340px' : recommendation ? '220px' : compact ? '180px' : '(max-width: 640px) 45vw, 260px'} quality={72}
              style={trimImage ? megaImageTrimStyle : undefined}
              data-mega-trim={trimImage || undefined} data-mega-wide={wideRecommendationImage || undefined} className={wideRecommendationImage ? 'glass-offer-card__wide-main' : 'object-contain'} /></div>
          </> : <div className="glass-offer-card__empty">PrimeHubMall</div>}
          {savingPercent > 0 ? <span className="glass-offer-card__discount"><Tag size={11} /> Save {savingPercent}%</span> : null}
        </div>
        <h3 className="glass-offer-card__title">{title}</h3>
        <div className="glass-offer-card__prices">
          <strong>{money(price)}</strong>
          {referencePrice > price ? <s>{money(referencePrice)}</s> : null}
        </div>
      </Link>
      {designs.length > 0 && <fieldset className="glass-offer-card__sizes glass-offer-card__designs" disabled={checking}>
        <legend>Design</legend>
        <div>{designs.map(item => <button key={item.name} type="button" title={item.name}
          aria-label={`Choose design ${item.name} for ${title}`} aria-pressed={selectedColor === item.name}
          tabIndex={clone ? -1 : undefined}
          onClick={() => { setSelectedColor(current => (current === item.name && designs.length > 1 ? '' : item.name)); setAdded(false); setError(''); }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {item.imageUrl ? <img src={normalizeImageUrl(item.imageUrl)} alt="" loading="lazy" /> : null}
          <span>{item.name}</span>
        </button>)}</div>
      </fieldset>}
      {sizes.length > 0 && <fieldset className="glass-offer-card__sizes" disabled={checking}>
        <legend>Available sizes <button type="button" tabIndex={clone ? -1 : undefined}
          aria-expanded={sizeDetailsOpen} onClick={() => setSizeDetailsOpen(open => !open)}>Size details</button></legend>
        <div>{sizes.map(size => <button key={size} type="button" title={size}
          aria-label={`Choose size ${size} for ${title}`} aria-pressed={selectedSize === size}
          tabIndex={clone ? -1 : undefined} onClick={() => chooseSize(size)}>{sizeLabel(size)}</button>)}</div>
        {selectedSize && sizes.includes(selectedSize) ? <p role="status" className="mega-card-size-info">Selected: {cardSizeDescription(selectedSize, String(product.category || 'Glass bangles'))}</p> : null}
        {sizeDetailsOpen && <div className="mega-card-size-details" role="region" aria-label={`Size details for ${title}`}>
          {sizes.map(size => <p key={size}>{cardSizeDescription(size, String(product.category || 'Glass bangles'))}</p>)}
        </div>}
      </fieldset>}
      {colors.length > 1 && !designs.length && <fieldset className="glass-offer-card__sizes" disabled={checking}>
        <legend>Available colours</legend>
        <div>{colors.map(color => <button key={color} type="button" aria-pressed={selectedColor === color}
          tabIndex={clone ? -1 : undefined} onClick={() => { setSelectedColor(color); setAdded(false); setError(''); }}>{color}</button>)}</div>
      </fieldset>}
      <div className="glass-offer-card__quantity">
        <label htmlFor={quantityId}>Quantity</label>
        <div>
          <button type="button" aria-label={`Decrease ${title} quantity`} disabled={checking || quantity <= 1} tabIndex={clone ? -1 : undefined}
            onClick={() => { setQuantity(Math.max(1, quantity - 1)); setAdded(false); }}><Minus size={12}/></button>
          <input id={quantityId} type="number" inputMode="numeric" min={1} max={MAX_MEGA_CART_QUANTITY} step={1}
            value={quantity} disabled={checking} tabIndex={clone ? -1 : undefined} aria-label={`Quantity for ${title}`}
            onChange={event => { setQuantity(Math.max(1, Math.min(MAX_MEGA_CART_QUANTITY, Math.floor(Number(event.target.value) || 1)))); setAdded(false); setError(''); }}/>
          <button type="button" aria-label={`Increase ${title} quantity`} disabled={checking || quantity >= MAX_MEGA_CART_QUANTITY} tabIndex={clone ? -1 : undefined}
            onClick={() => { setQuantity(Math.min(MAX_MEGA_CART_QUANTITY, quantity + 1)); setAdded(false); }}><Plus size={12}/></button>
        </div>
      </div>
      {added ? <Link href="/cart" prefetch={false} tabIndex={clone ? -1 : undefined} className="glass-offer-card__action" aria-label={`My Cart after adding ${title}`}>
        <ShoppingCart size={16} aria-hidden="true" className="text-white"/> My Cart
      </Link> : <button type="button" className="glass-offer-card__action" onClick={() => void addSelected()}
        disabled={checking} tabIndex={clone ? -1 : undefined}
        aria-label={`Add ${title}${selectedSize ? ` size ${selectedSize}` : ''} to cart`}>
        <ShoppingCart size={14} />
        {checking ? 'Adding…' : 'Add to Cart'}
      </button>}
      {error && !clone ? <p role="alert" className="glass-offer-card__error">{error}</p> : null}
    </article>
  );
}

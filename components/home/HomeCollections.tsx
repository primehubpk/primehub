"use client";

import RetryableStorefrontImage from '@/components/RetryableStorefrontImage';
import { HomeProductEditButton } from '@/components/home/HomeProductEditProvider';
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, Eye, Package, ShoppingCart, SlidersHorizontal } from "lucide-react";
import FastProductLink from "@/components/FastProductLink";
import CardSizePicker from '@/components/shop/CardSizePicker';
import { hasMismatchedHandSizes } from '@/lib/cardSizeLabels';
import { getMegaDealAvailableSizes } from '@/lib/glassOffers';
import HomeHeading from "@/components/home/HomeHeading";
import { useSettings } from "@/lib/useSettings";
import { useCartStore } from "@/lib/cartStore";
import {
  availableStockOf,
  imageCandidatesOf,
  imageOf,
  originalOf,
  productHasVariants,
  titleOf,
  type Product,
} from "@/components/shop/ShopTypes";
import { isDirectStorefrontImage, normalizeImageUrl } from "@/lib/imageUrl";
import { getEffectivePrice } from "@/lib/dealPricing";
import { getVerifiedDealProduct } from "@/lib/verifiedDealProduct";
import { isWholesaleProduct } from "@/lib/wholesale";
import HomeRailFrame from './HomeRailFrame';
import { Commerce3DBanner } from './HomeCommerceRails';
import { useContinuousHomeRail } from '@/lib/useContinuousHomeRail';
import { useVisitProductOrder } from '@/lib/useVisitProductOrder';
import { isDedicatedDealProduct } from '@/lib/glassOffers';
import { orderHomeProducts } from '@/lib/homeRailOrder';
import { ShopFilterPanel, FilterDrawer } from '@/components/shop/CatalogFilters';
import { productMatchesCategory } from '@/lib/categoryUtils';
import type { Category } from '@/components/shop/ShopTypes';
import '@/components/shop/shop.css';
import {
  isWholesalePriceBucket,
  matchesPriceBucket,
  matchesSaleMelaBucket,
  saleMelaBucketLabel,
  saleMelaPriceRange,
  sortPriceBuckets,
} from "@/lib/priceBucketUtils";

export function homePrice(product: Product) {
  return getEffectivePrice({
    price: Number(product.normalPrice || product.price || 0),
    dealPrice: Number(product.dealPrice || 0),
    dealDay: String(product.dealDay || ""),
  });
}

function productTime(product: Product) {
  const value = product.createdAt || product.updatedAt;
  if (typeof value?.toMillis === "function") return value.toMillis();
  const parsed = new Date(value || 0).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function seededUnit(seed: number, key: string) {
  let hash = (seed ^ 0x811c9dc5) >>> 0;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  hash ^= hash << 13;
  hash ^= hash >>> 17;
  hash ^= hash << 5;
  return (hash >>> 0) / 4294967295;
}

function shuffleWithNewArrivalPriority(products: Product[], seed: number) {
  if (products.length < 2 || seed === 0) return [...products];

  const newest = [...products].sort(
    (a, b) => productTime(b) - productTime(a) || b.id.localeCompare(a.id),
  );
  const timestamped = newest.filter((product) => productTime(product) > 0);
  const freshnessRank = new Map<string, number>();
  timestamped.forEach((product, index) => {
    const denominator = Math.max(1, timestamped.length - 1);
    freshnessRank.set(product.id, 1 - index / denominator);
  });

  return [...products].sort((a, b) => {
    const aFreshness = freshnessRank.get(a.id) ?? 0;
    const bFreshness = freshnessRank.get(b.id) ?? 0;
    const aScore = seededUnit(seed, a.id) * 0.55 + aFreshness * 0.9;
    const bScore = seededUnit(seed, b.id) * 0.55 + bFreshness * 0.9;
    return bScore - aScore || b.id.localeCompare(a.id);
  });
}

function shuffleBySeed(products: Product[], seed: number) {
  if (products.length < 2 || seed === 0) return [...products];
  return [...products].sort(
    (a, b) =>
      seededUnit(seed, b.id) - seededUnit(seed, a.id) ||
      a.id.localeCompare(b.id),
  );
}

function newestHomeRow(
  products: Product[],
  amount: number,
  wholesale: boolean,
) {
  return [...products].sort((a, b) => {
    if (!wholesale) {
      const exactDifference =
        Number(homePrice(b) === amount) - Number(homePrice(a) === amount);
      if (exactDifference !== 0) return exactDifference;
    }

    const freshnessDifference = productTime(b) - productTime(a);
    if (freshnessDifference !== 0) return freshnessDifference;

    const priceDifference = homePrice(a) - homePrice(b);
    if (priceDifference !== 0) return priceDifference;
    return a.id.localeCompare(b.id);
  });
}

function buildHomeTwoRowProducts(
  products: Product[],
  amount: number,
  seed: number,
  wholesale: boolean,
) {
  if (products.length < 2) return [...products];

  if (!wholesale) {
    // Keep the medallion price in the first visible 2x2 slots whenever enough
    // exact-price products exist. Rotate those exact-price cards on refresh
    // with a strong freshness/new-arrival bias. The horizontal trail can then
    // continue with every higher-priced product in the same Sale Mela rail.
    const exactPrice = shuffleWithNewArrivalPriority(
      products.filter((product) => homePrice(product) === amount),
      (seed ^ amount) >>> 0,
    );
    const higherPriceTrail = shuffleWithNewArrivalPriority(
      products.filter((product) => homePrice(product) > amount),
      (seed ^ amount ^ 0xa54ff53a) >>> 0,
    );
    return [...exactPrice, ...higherPriceTrail];
  }

  // Wholesale keeps its stable refresh order with newer packs favoured.
  const priorityOrder = newestHomeRow(products, amount, true);
  const topRowCount = Math.ceil(products.length / 2);
  const topRow = priorityOrder.slice(0, topRowCount);
  const topRowIds = new Set(topRow.map((product) => product.id));
  const bottomSource = products.filter((product) => !topRowIds.has(product.id));
  const bottomRow = shuffleBySeed(
    bottomSource,
    (seed ^ 0x7f4a7c15) >>> 0,
  );

  const interleaved: Product[] = [];
  const columns = Math.max(topRow.length, bottomRow.length);
  for (let index = 0; index < columns; index += 1) {
    if (topRow[index]) interleaved.push(topRow[index]);
    if (bottomRow[index]) interleaved.push(bottomRow[index]);
  }
  return interleaved;
}

function isKidsWholesaleProduct(product: Product) {
  const searchable = `${titleOf(product)} ${product.packDescription || ""}`.toLowerCase();
  return /\bkids?\b/.test(searchable);
}

export function HomeProductCard({
  product,
  horizontal = false,
  pack = false,
  badgeText,
}: {
  product: Product;
  horizontal?: boolean;
  pack?: boolean;
  badgeText?: string;
  cropImageEdges?: boolean;
}) {
  const addItem = useCartStore((s) => s.addItem);
  const openVariantModal = useCartStore((s) => s.openVariantModal);
  const [added, setAdded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [actionError, setActionError] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const price = homePrice(product);
  // The branded image host has an intermittent TLS failure; use the verified R2 mirror for every candidate.
  const imageCandidates = imageCandidatesOf(product).map(normalizeImageUrl);
  const src = imageCandidates[0] || '';
  const cardHasPrice = price > 0;
  const needsSizeConfirmation = hasMismatchedHandSizes(product);

  async function add() {
    if (!cardHasPrice || checking) return;
    setChecking(true);
    setActionError('');
    try {
      // Home cards intentionally contain no variant matrix. Never fall back to
      // that incomplete card when the fresh product lookup fails: a customer
      // could otherwise add an item without choosing its required variant.
      const currentProduct = await getVerifiedDealProduct(product.id) as Product;
      const currentPrice = homePrice(currentProduct);
      const currentSrc = imageOf(currentProduct) || src;
      if (selectedSize && !getMegaDealAvailableSizes(currentProduct).includes(selectedSize)) {
        throw new Error('That size is no longer in stock. Please choose another size.');
      }

      if (productHasVariants(currentProduct) &&
          openVariantModal({ ...currentProduct, price: currentPrice, image: currentSrc, imageUrl: currentSrc, preferredSize: selectedSize || undefined }, 'cart')) {
        setUnavailable(false);
        return;
      }

      if (availableStockOf(currentProduct) <= 0 || currentPrice <= 0) {
        setUnavailable(true);
        return;
      }

      addItem({
        id: currentProduct.id,
        productId: currentProduct.id,
        category: String(currentProduct.category || ''),
        name: titleOf(currentProduct),
        price: currentPrice,
        originalPrice: originalOf(currentProduct) || currentPrice,
        image: currentSrc,
        imageUrl: currentSrc,
        dealDay: currentProduct.dealDay,
      });
      setUnavailable(false);
      setAdded(true);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not verify product options. Please retry.');
    } finally {
      setChecking(false);
    }
  }

  return (
    <article
      className={`home-product relative ${horizontal ? "home-product-horizontal" : ""}`}
    >
      <HomeProductEditButton product={product} />
      <FastProductLink
        product={product}
        className="home-product-image"
        aria-label={`View ${titleOf(product)}`}
      >
        {src ? (
          <RetryableStorefrontImage
            src={src}
            fallbackSrcs={imageCandidates.slice(1)}
            alt={titleOf(product)}
            fill
            unoptimized={isDirectStorefrontImage(src)}
            sizes="(max-width: 600px) 40vw, 300px"
            className="object-contain object-center p-1"
          />
        ) : (
          <Package aria-label="Image unavailable" />
        )}
        {badgeText ? (
          <span className="home-product-badge home-product-badge-new">
            <span aria-hidden="true">✦</span>
            {badgeText}
          </span>
        ) : null}
      </FastProductLink>
      <div className="home-product-info">
        <FastProductLink product={product} className="home-product-title">
          {titleOf(product)}
        </FastProductLink>
        {pack && (
          <span className="home-pack-description">
            {product.packDescription || "Wholesale collection"}
          </span>
        )}
        <strong className="home-price">
          Rs. {price.toLocaleString("en-PK")}
        </strong>
        <CardSizePicker sizes={product.availableSizes} selected={selectedSize} onSelect={size => { setSelectedSize(size); setAdded(false); setActionError(''); }}
          title={titleOf(product)} category={String(product.category || '')} disabled={checking} className="my-2" />
        {needsSizeConfirmation ? (
          <FastProductLink product={product} className="home-add"
            aria-label={`Confirm product options for ${titleOf(product)}`}>
            <span>Confirm options</span><Eye size={15} />
          </FastProductLink>
        ) : (
          <button className="home-add" type="button" onClick={add}
            disabled={!cardHasPrice || checking}
            aria-label={`${unavailable ? "Out of stock:" : "Add to cart:"} ${titleOf(product)}`}>
            <span aria-live="polite">
              {checking ? "Checking options…" : unavailable ? "Out of stock" : added ? "Add another" : "Add to cart"}
            </span>
            <ShoppingCart size={15} />
          </button>
        )}
        {actionError ? <small role="alert" className="mt-1 block text-[10px] font-semibold text-red-700">{actionError}</small> : null}
      </div>
    </article>
  );
}

function bucketAnchor(amount: number | null, wholesale: boolean) {
  return wholesale ? "bucket-wholesale" : `bucket-${Number(amount)}`;
}

function bucketHref(amount: number | null, wholesale: boolean) {
  return `/primehubmall/salemela#${bucketAnchor(amount, wholesale)}`;
}

function sortBySalePrice(products: Product[]) {
  return [...products].sort(
    (a, b) => homePrice(a) - homePrice(b) || a.id.localeCompare(b.id),
  );
}

function stableSaleMelaSeed(products: Product[]) {
  let hash = 2166136261;
  const keys = products
    .map((product) => `${product.id}|${homePrice(product)}|${productTime(product)}`)
    .sort();

  for (const key of keys) {
    for (let index = 0; index < key.length; index += 1) {
      hash ^= key.charCodeAt(index);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
  }

  return hash || 1;
}

function orderHomeSaleMelaProducts(
  products: Product[],
  amount: number,
  seed: number,
) {
  const exactPrice = orderHomeProducts(
    products.filter((product) => homePrice(product) === amount), seed ^ amount,
  );

  const higherPrices = products
    .filter((product) => homePrice(product) > amount)
    .sort((a, b) => {
      const priceDifference = homePrice(a) - homePrice(b);
      if (priceDifference !== 0) return priceDifference;
      const freshnessDifference = productTime(b) - productTime(a);
      if (freshnessDifference !== 0) return freshnessDifference;
      return a.id.localeCompare(b.id);
    });

  // Only the price printed on the medallion rotates. Higher priced items
  // retain their order in the same rail and never move to another rail.
  return [...exactPrice, ...higherPrices];
}

const standaloneGridStyle = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "6px",
  overflow: "visible",
  paddingBottom: "3px",
  scrollSnapType: "none",
} as const;

const HOME_RAIL_INITIAL_PRODUCTS = 16;
const HOME_RAIL_PRODUCT_BATCH = 16;
const HOME_GRID_INITIAL_PRODUCTS = 24;
const HOME_GRID_PRODUCT_BATCH = 24;
// Dec 16 owner decision: the HOME Sale Mela starts with 8 per price band, then 20 more at a time behind an "Aur dikhayein" button
// (no automatic loading on scroll), so the homepage ends. Every product stays reachable.
const HOME_VERTICAL_INITIAL_PRODUCTS = 8;
const HOME_VERTICAL_PRODUCT_BATCH = 20;

function ProgressiveHomeSaleProducts({
  products,
  standalone,
  verticalHome = false,
  wholesale,
  href,
  label,
  cropImageEdges = false,
  inlineFilters,
}: {
  products: Product[];
  standalone: boolean;
  verticalHome?: boolean;
  wholesale: boolean;
  href: string;
  label: string;
  cropImageEdges?: boolean;
  inlineFilters?: ReactNode;
}) {
  const initialLimit = verticalHome ? HOME_VERTICAL_INITIAL_PRODUCTS : standalone ? HOME_GRID_INITIAL_PRODUCTS : HOME_RAIL_INITIAL_PRODUCTS;
  const batchSize = verticalHome ? HOME_VERTICAL_PRODUCT_BATCH : standalone ? HOME_GRID_PRODUCT_BATCH : HOME_RAIL_PRODUCT_BATCH;
  const [limit, setLimit] = useState(initialLimit);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const movingRailRef = useRef<HTMLDivElement>(null);
  // Vertical Sale Mela starts with the first real product in the configured price band.
  // Only horizontal carousels rotate on a new visit; do not shuffle the vertical list.
  const { items: visitProducts, ready } = useVisitProductOrder(products, `sale-${href}`, movingRailRef, !standalone && !verticalHome);

  useEffect(() => {
    setLimit(initialLimit);
  }, [initialLimit, products.length]);

  useEffect(() => {
    // Only the standalone Sale Mela page auto-loads; the home list waits for the button.
    if (!standalone || verticalHome || limit >= products.length) return;
    const node = loadMoreRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLimit((count) => Math.min(products.length, count + batchSize));
        }
      },
      { rootMargin: "700px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [batchSize, limit, products.length, standalone, verticalHome]);

  // The final vertical Sale Mela must eventually display EVERY product,
  // even on phones where IntersectionObserver misses a 1px sentinel.
  // Expand in short batches to avoid hydrating hundreds of cards in one frame.
  // Mobile: do not eagerly mount hundreds of products in all four collections
  // while the visitor is still looking at Mega Deals. This slows hydration and
  // makes the visible first images appear unchanged after refresh.
  // Load the NEXT batch when its own sentinel approaches the viewport.
  // The scroll listener is a fallback for mobile IntersectionObserver delays.
  useEffect(() => {
    // Home list: button only (see HOME_VERTICAL_* above). Kept for reference, never runs on home.
    if (verticalHome || standalone || limit >= products.length) return;
    const checkNearEnd = () => {
      const node = loadMoreRef.current;
      if (!node) return;
      const bounds = node.getBoundingClientRect();
      if (bounds.top <= window.innerHeight + 1100 && bounds.bottom >= -200) {
        setLimit((count) => Math.min(products.length, count + batchSize));
      }
    };
    const first = window.setTimeout(checkNearEnd, 180);
    window.addEventListener('scroll', checkNearEnd, { passive: true });
    window.addEventListener('resize', checkNearEnd);
    return () => {
      window.clearTimeout(first);
      window.removeEventListener('scroll', checkNearEnd);
      window.removeEventListener('resize', checkNearEnd);
    };
  }, [verticalHome, limit, products.length, batchSize]);

  // OWNER LOCK: every home product is reachable in one horizontal row.
  // Only the separate standalone page retains its existing progressive grid.
  const visibleProducts = standalone ? products.slice(0, limit) : verticalHome ? visitProducts.slice(0, limit) : visitProducts;
  const loopProducts = visibleProducts;
  const filterRef = useRef<HTMLDivElement>(null);
  const leadProductsRef = useRef<HTMLDivElement>(null);
  const [leadCount, setLeadCount] = useState(4);
  const hasInlineFilters = Boolean(inlineFilters);
  const leadSize = hasInlineFilters ? Math.min(leadCount, visibleProducts.length) : 0;

  // Match the single-column lead to the full filter panel; the remaining
  // products return to the regular two-column grid.
  useEffect(() => {
    if (!hasInlineFilters || !verticalHome) return;
    const panel = filterRef.current;
    const lead = leadProductsRef.current;
    if (!panel || !lead) return;
    const measure = () => {
      if (!window.matchMedia('(max-width: 1023px)').matches) return;
      const height = panel.getBoundingClientRect().height;
      const leadHeight = lead.getBoundingClientRect().height;
      const last = lead.lastElementChild;
      if (!height || !last) return;
      const lastHeight = last.getBoundingClientRect().height;
      if (leadHeight < height && leadSize < visibleProducts.length) {
        setLeadCount(leadSize + 1);
      } else if (leadSize > 1 && leadHeight - lastHeight - 10 >= height) {
        setLeadCount(leadSize - 1);
      }
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(panel);
    observer?.observe(lead);
    window.addEventListener('resize', measure);
    measure();
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [hasInlineFilters, verticalHome, leadSize, visibleProducts.length]);
  useContinuousHomeRail(movingRailRef, { enabled: !standalone && !verticalHome, itemCount: loopProducts.length, speed: 24, startDelayMs: 8000 });

  const renderProduct = ({ product, index, copy }: { product: Product; index: number; copy: number }) => (
    <div key={`${copy}:${index}:${product.id}`}
      data-loop-original={!standalone && copy === 0 && index === 0 ? '' : undefined}
      data-loop-copy={!standalone && copy === 1 && index === 0 ? '' : undefined}
      style={{ minWidth: 0 }}>
      <HomeProductCard product={product} pack={wholesale} cropImageEdges={cropImageEdges} />
    </div>
  );

  return (
    <div
      ref={movingRailRef}
      className={`home-sale-products [scrollbar-width:none]${verticalHome ? " home-sale-products--vertical" : ""}`}
      style={verticalHome ? { display: 'grid', gap: '10px', overflow: 'visible', paddingBottom: '8px' } : standalone ? standaloneGridStyle : {
        display: "grid",
        gridTemplateColumns: "none",
        gridAutoFlow: "column",
        gridTemplateRows: "repeat(1, auto)",
        gridAutoColumns: "min(calc((100% - 10px) / 2), 208px)",
        gap: "8px 10px",
        overflowX: "auto",
        overscrollBehaviorX: "contain",
        paddingBottom: "3px",
        scrollSnapType: "none",
      }}
      aria-label={label}
      aria-busy={!ready}

    >
      {hasInlineFilters && (
        <div className="home-sale-filter-lead">
          <div ref={filterRef} className="home-sale-filter-lead-panel">{inlineFilters}</div>
          <div ref={leadProductsRef} className="home-sale-filter-lead-products">
            {visibleProducts.slice(0, leadSize).map((product, index) => renderProduct({ product, index, copy: 0 }))}
          </div>
        </div>
      )}
      {visibleProducts.length ? (
        (standalone || verticalHome ? visibleProducts.slice(leadSize).map((product, index) => ({ product, index: index + leadSize, copy: 0 }))
          : (loopProducts.length > 1 ? [0, 1] : [0]).flatMap((copy) => loopProducts.map((product, index) => ({ product, index, copy })))).map(renderProduct)
      ) : (
        <p className="home-empty">
          New offers are on their way.{" "}
          <Link href={href} prefetch={!standalone}>
            Browse collection <ChevronRight size={14} />
          </Link>
        </p>
      )}
      {(standalone || verticalHome) && limit < products.length ? (
        <div
          ref={loadMoreRef}
          aria-hidden={!verticalHome}
          role={verticalHome ? "status" : undefined}
          className={verticalHome ? "home-sale-progress" : undefined}
          style={verticalHome
            ? { gridColumn: "1 / -1", minHeight: "42px" }
            : { gridColumn: "1 / -1", height: "1px" }}
        >
          {verticalHome ? (
            <>
              <span>{Math.min(limit, products.length)} / {products.length} products</span>
              <button
                type="button"
                className="home-sale-progress__more"
                onClick={() => setLimit((count) => Math.min(products.length, count + batchSize))}
              >
                Aur dikhayein ({Math.min(batchSize, products.length - limit)} products)
              </button>
            </>
          ) : null}
        </div>
      ) : verticalHome && products.length > 0 ? (
        <div className="home-sale-progress home-sale-progress--complete" style={{ gridColumn: "1 / -1" }}>
          Is range ke tamam {products.length} products show ho gaye.
        </div>
      ) : null}
    </div>
  );
}

export default function HomeCollections({
  products,
  standalone = false,
  embeddedHome = false,
  verticalHome = false,
  categories = [],
}: {
  products: Product[];
  categories?: Category[];
  standalone?: boolean;
  embeddedHome?: boolean;
  verticalHome?: boolean;
  onSelect?: (amount: number | null) => void;
  onWholesaleSelect?: () => void;
}) {
  const { settings } = useSettings();
  const saleSectionRef = useRef<HTMLElement>(null);
  const [category, setCategory] = useState("all");
  const [maxPrice, setMaxPrice] = useState("all");
  const [wholesaleOnly, setWholesaleOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  // Filters start closed on the homepage (the "Shop By" button opens them) so products show first.
  const [inlineFiltersOpen, setInlineFiltersOpen] = useState(!verticalHome);
  const [onlyDeals, setOnlyDeals] = useState(false);
  const clearAll = () => { setCategory("all"); setMaxPrice("all"); setWholesaleOnly(false); setOnlyDeals(false); };
  const moveHomeSale = (direction: number, anchor?: string) => {
    const frame = anchor ? document.getElementById(anchor) : saleSectionRef.current;
    const rail = frame?.querySelector<HTMLElement>('.home-sale-products');
    if (!rail) return;
    rail.dispatchEvent(new Event('click'));
    rail.scrollBy({ left: direction * (rail.clientWidth + 10), behavior: 'smooth' });
  };
  // Always reflect the latest published catalog after its first-party refresh.
  // The previous homeSaleCatalog state froze the very first snapshot forever.
  const catalog = products.filter((product) =>
    product.published !== false && product.active !== false && !isDedicatedDealProduct(product, settings.glassDealShowcase) &&
    (!verticalHome || productMatchesCategory(category, product, categories)),
  );
  const saleShuffleSeed = stableSaleMelaSeed(catalog);
  const activeBuckets = sortPriceBuckets(
    (settings.priceBuckets || []).filter((bucket) => bucket.active),
  );
  const packs = catalog.filter(isWholesaleProduct);

  // Owner's final HOME Sale Mela is exactly three full retail bands then
  // Wholesale. Use configured bucket details when available; the three
  // canonical bands must not disappear because an old config lacks one.
  const buckets = verticalHome
    ? [
        ...([99, 299, 999] as const).map((amount, index) =>
          activeBuckets.find((bucket) => !isWholesalePriceBucket(bucket) && Number(bucket.amount) === amount)
          ?? {
            id: `home-sale-${amount}`, title: saleMelaBucketLabel(amount),
            amount, iconUrl: '', accent: '#b98538', sortOrder: index + 1,
            active: true,
          },
        ),
        ...(packs.length > 0 ? [
          activeBuckets.find(isWholesalePriceBucket)
          ?? {
            id: 'home-sale-wholesale', title: 'Wholesale Packages',
            amount: null, iconUrl: '', accent: '#0c705e',
            sortOrder: 4, active: true,
          },
        ] : []),
      ]
    : activeBuckets;
  const visibleBuckets = verticalHome ? buckets.filter(bucket => wholesaleOnly ? isWholesalePriceBucket(bucket) : maxPrice !== "all" ? !isWholesalePriceBucket(bucket) && Number(bucket.amount) === Number(maxPrice) : true) : buckets;
  const productCount = catalog.filter(product => wholesaleOnly ? isWholesaleProduct(product) : maxPrice === "all" || (!isWholesaleProduct(product) && matchesSaleMelaBucket(homePrice(product), Number(maxPrice)))).length;
  const panelProps = { categories, category, setCategory, maxPrice, setMaxPrice, onlyDeals, setOnlyDeals, wholesaleOnly, setWholesaleOnly, clearAll, productCount };
  const kidsPacks = packs.filter(isKidsWholesaleProduct);
  const regularPacks = packs.filter((product) => !isKidsWholesaleProduct(product));

  return (
    <>
      {buckets.length > 0 && (
        <section
          className={standalone ? "home-sale" : verticalHome ? "home-sale home-sale-home home-sale-home--vertical" : "home-sale home-sale-home"}
          aria-label="PrimeHubMall Sale Mela"
          ref={saleSectionRef}
        >
          {standalone ? (
            <HomeHeading>
              <>PrimeHubMall <span className="text-[#d60707]">Sale Mela</span></>
            </HomeHeading>
          ) : null}

          {verticalHome && <div className="home-sale-shop-toolbar"><div><p className="text-[10px] font-black uppercase tracking-wider text-[#0F6A5F]">PrimeHubMall</p><h2 className="text-xl font-black">Sale Mela <span className="text-xs text-black/50">— {productCount} products</span></h2></div><button type="button" className="shop-mobile-filter" aria-expanded={inlineFiltersOpen} aria-controls="home-sale-shop-by" onClick={() => setInlineFiltersOpen(value => !value)}><SlidersHorizontal size={15}/> {inlineFiltersOpen ? "Hide filters" : "Shop By"}</button></div>}
          <div className={verticalHome ? "shop-catalog-layout home-sale-shop-layout" : undefined}>
          <div className={verticalHome ? "shop-results" : undefined}>
          {visibleBuckets.map((bucket, bucketIndex) => {
            const wholesale = isWholesalePriceBucket(bucket);
            // The separate Wholesale Packages collection follows all three retail bands.
            const amount = Number(bucket.amount || 0);
            const anchor = bucketAnchor(bucket.amount ?? null, wholesale);
            const href = standalone
              ? `#${anchor}`
              : bucketHref(bucket.amount ?? null, wholesale);
            const saleRange = saleMelaPriceRange(amount);
            const packSource = standalone && wholesale ? regularPacks : packs;
            const baseMatches = wholesale
              ? sortBySalePrice(packSource)
              : sortBySalePrice(
                  catalog.filter((product) => {
                    if (isWholesaleProduct(product)) return false;
                    const price = homePrice(product);
                    return saleRange
                      ? matchesSaleMelaBucket(price, amount)
                      : matchesPriceBucket(price, buckets, amount);
                  }),
                );
            if (verticalHome && bucketIndex !== 0 && (category !== "all" || maxPrice !== "all" || wholesaleOnly) && baseMatches.length === 0) return null;
            const matches = verticalHome
              // Include all products in each range: Rs. 1–98 were previously
              // dropped by the horizontal-only exact-price ordering helper.
              ? baseMatches
              : standalone
                ? wholesale
                  ? shuffleWithNewArrivalPriority(baseMatches, saleShuffleSeed)
                  : baseMatches
                : buildHomeTwoRowProducts(
                    baseMatches,
                    amount,
                    saleShuffleSeed,
                    wholesale,
                  );
            const kidsMatches = standalone && wholesale
              ? shuffleWithNewArrivalPriority(
                  sortBySalePrice(kidsPacks),
                  (saleShuffleSeed ^ 0x9e3779b9) >>> 0,
                )
              : [];

            const budgetLink = (
              <Link
                className="home-budget"
                href={href}
                prefetch={!standalone}
                style={standalone ? {
                  width: "clamp(96px, 23vw, 145px)",
                  padding: "0",
                  marginBottom: "12px",
                } : undefined}
                aria-label={`Browse ${bucket.title} in PrimeHubMall Sale Mela`}
              >
                <span className="home-budget-medallion">
                  {wholesale ? (
                    <Package size={42} />
                  ) : (
                    <>
                      <small>Rs.</small>
                      <b>{amount.toLocaleString("en-PK")}</b>
                    </>
                  )}
                </span>
                <span className="home-budget-label">
                  {standalone && !wholesale ? saleMelaBucketLabel(amount) : !wholesale && amount === 99 ? "Rs. 99–298" : !wholesale && amount === 299 ? "Rs. 299–998" : !wholesale && amount === 999 ? "Rs. 999+" : bucket.title}
                </span>
              </Link>
            );

            return (
              <HomeRailFrame
                key={bucket.id}
                title={wholesale ? 'Wholesale' : `Sale Mela · ${saleMelaBucketLabel(amount)}`}
                href={href}
                icon={wholesale ? <Package size={27} /> : <b className="text-lg">{amount}</b>}
                className={
                  standalone
                    ? `home-sale-standalone-frame${embeddedHome && !wholesale ? ' home-sale-embedded-retail-frame' : ''}`
                    : `home-sale-home-frame${wholesale ? ' home-sale-wholesale-frame' : ''}`
                }
                hideHeader={verticalHome ? !wholesale : !standalone || (embeddedHome && !wholesale)}
              >
              {!standalone ? (
                <Commerce3DBanner kind={wholesale ? 'wholesale' : 'sale'}
                  showArrows={!verticalHome}
                  title={wholesale ? 'Wholesale Deals' : amount === 999 ? 'Rs. 999+' : saleMelaBucketLabel(amount)}
                  eyebrow={wholesale ? 'SALE MELA · WHOLESALE' : 'SALE MELA'}
                  href={bucketHref(bucket.amount ?? null, wholesale) as `/primehubmall/salemela#${string}`}
                  images={matches.map(product => normalizeImageUrl(imageOf(product)))}
                  onMove={direction => moveHomeSale(direction, anchor)}/>
              ) : null}
              <div
                id={anchor}
                className={`home-sale-row scroll-mt-24 ${wholesale ? "home-sale-wholesale" : ""}`}
                style={standalone ? { display: "block", marginBottom: "28px" } : undefined}
              >
                {standalone && wholesale && kidsPacks.length > 0 ? (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                    aria-label="Wholesale collection shortcuts"
                  >
                    {budgetLink}
                    <Link
                      className="home-budget"
                      href="#bucket-kids-metal-wholesale"
                      style={{
                        width: "clamp(96px, 23vw, 145px)",
                        padding: "0",
                        marginBottom: "12px",
                      }}
                      aria-label="Jump to Kids Metal Wholesale"
                    >
                      <span className="home-budget-medallion">
                        <Package size={34} />
                        <small style={{ marginTop: "2px", fontWeight: 900 }}>KIDS</small>
                      </span>
                      <span className="home-budget-label">Kids Metal Wholesale</span>
                    </Link>
                  </div>
                ) : standalone ? budgetLink : null}

                <ProgressiveHomeSaleProducts
                  products={matches}
                  standalone={standalone}
                  verticalHome={verticalHome}
                  wholesale={wholesale}
                  href={href}
                  label={`${bucket.title} products`}
                  cropImageEdges={standalone && wholesale}
                  inlineFilters={verticalHome && bucketIndex === 0 && inlineFiltersOpen ? <aside id="home-sale-shop-by" className="home-sale-inline-filters is-open" aria-label="Sale Mela filters"><ShopFilterPanel {...panelProps}/></aside> : undefined}
                />

                {standalone && wholesale && kidsPacks.length > 0 ? (
                  <section
                    id="bucket-kids-metal-wholesale"
                    className="scroll-mt-24"
                    style={{ marginTop: "30px" }}
                    aria-label="Kids Metal Wholesale"
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        marginBottom: "12px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span
                          className="home-budget-medallion"
                          style={{ width: "58px", height: "58px", flex: "0 0 58px" }}
                          aria-hidden="true"
                        >
                          <Package size={27} />
                        </span>
                        <div>
                          <p style={{ fontSize: "18px", fontWeight: 900, lineHeight: 1.1 }}>
                            Kids Metal Wholesale
                          </p>
                          <p style={{ marginTop: "4px", fontSize: "12px", color: "rgba(0,0,0,.55)" }}>
                            Kids wholesale packs
                          </p>
                        </div>
                      </div>
                      <span style={{ fontSize: "11px", fontWeight: 800, color: "rgba(0,0,0,.48)" }}>
                        {kidsMatches.length} packs
                      </span>
                    </div>

                    <ProgressiveHomeSaleProducts
                      products={kidsMatches}
                      standalone
                      wholesale
                      href="#bucket-kids-metal-wholesale"
                      label="Kids Metal Wholesale products"
                      cropImageEdges
                    />
                  </section>
                ) : null}
              </div>
              </HomeRailFrame>
            );
          })}
          {verticalHome && productCount === 0 && <p className="rounded-xl bg-white p-5 text-sm">No products match these filters. <button type="button" className="font-bold text-[#0F6A5F]" onClick={clearAll}>Clear all</button></p>}
          </div></div>
          {verticalHome && <FilterDrawer {...panelProps} filtersOpen={filtersOpen} setFiltersOpen={setFiltersOpen}/>}
        </section>
      )}
    </>
  );
}

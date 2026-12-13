'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  PackageCheck,
  RefreshCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';

import ProductShareButton from '@/components/ProductShareButton';
import DealConfetti from '@/components/product-detail/DealConfetti';
import ProductBelowFold from '@/components/product-detail/ProductBelowFold';
import ProductHero from '@/components/product-detail/ProductHero';
import ProductPricing from '@/components/product-detail/ProductPricing';
import ProductPurchasePanel from '@/components/product-detail/ProductPurchasePanel';
import ProductVideoModal from '@/components/product-detail/ProductVideoModal';
import VariantSelectorBottomSheet from '@/components/product-detail/VariantSelectorBottomSheet';
import { useProductDetail } from '@/components/product-detail/useProductDetail';
import { cacheProductForNavigation } from '@/lib/productNavigationCache';
import BackHomeLink from '@/components/BackHomeLink';
import { clearReturnPath, closeProductOverlayNow, isProductOverlayOpen, readReturnPath } from '@/lib/productOverlay';
import type { Product } from '@/components/product-detail/ProductDetailTypes';
import { rememberSalarProductHelpContext } from '@/lib/salar/clientProductHelp';
import { makeTikTokContent, trackTikTokEvent } from '@/lib/tiktokPixel';

type Props = {
  initialProduct?: Product | null;
  productId?: string;
  bigDeal?: boolean;
};

function safeProductDescription(product: Product): string {
  const description = String(product.description || '').trim();
  const legacyBangleTemplate = 'boxed glass bangles ready for gifting and resale';
  if (!description.toLowerCase().includes(legacyBangleTemplate)) return description;

  const title = String(product.title || product.name || 'This product').trim();
  const category = String(product.category || '').toLowerCase();
  const isGlassBangle = category.includes('glass bangle') || /glass\s+bangles?/i.test(title);
  if (isGlassBangle) return description;

  if (category.includes('kids garment')) return `${title}. Kids clothing item shown in the product photos. Please check the images for the exact design, included pieces and size availability before ordering.`;
  if (category.includes('hair')) return `${title}. Hair accessory shown in the product photos. Please check the images for the exact style and included pieces before ordering.`;
  if (category.includes('jewellery') || category.includes('jewelry')) return `${title}. Jewellery item shown in the product photos. Please check the images for the exact design and included pieces before ordering.`;
  if (category.includes('handbag') || category.includes('ladies bags')) return `${title}. Ladies handbag shown in the product photos. Please check the images for the exact colour, shape and details before ordering.`;
  if (category.includes('watch')) return `${title}. Watch shown in the product photos. Please check the images for the exact dial, strap and included accessories before ordering.`;
  if (category.includes('kids shoes') || category.includes('footwear')) return `${title}. Kids footwear shown in the product photos. Please check the images for the exact design and size availability before ordering.`;
  if (category.includes('makeup')) return `${title}. Makeup item shown in the product photos. Please check the images for the exact shade and included contents before ordering.`;
  if (category.includes('plastic')) return `${title}. Plastic bangles shown in the product photos. Please confirm the required size and pack quantity before ordering.`;
  if (category.includes('stainless')) return `${title}. Stainless-steel bangles shown in the product photos. Please confirm the required size and pack quantity before ordering.`;
  if (category.includes('metal bangle') || category.includes('kids bangle')) return `${title}. Bangle item shown in the product photos. Please confirm the exact design, size and pack quantity before ordering.`;
  return `${title}. Please refer to the product photos for the exact design, colour and included pieces. Confirm the available size and pack quantity before ordering.`;
}

function ProductBackButton() {
  const router = useRouter();
  const goBack = () => {
    if (isProductOverlayOpen()) { closeProductOverlayNow(); return; }
    // Overlay close puts the shop URL back in this same tap. A real product
    // page, or a restore that did not stick, still has to leave. Client
    // navigation keeps the pictures; a full reload is only the stuck fallback.
    if (!window.location.pathname.startsWith('/product/')) return;
    const saved = readReturnPath();
    clearReturnPath();
    const destination = saved && saved.startsWith('/') && !saved.startsWith('/product/') ? saved : '/';
    router.replace(destination, { scroll: false });

  };
  return (
    <button
      type="button"
      className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-white shadow-sm"
      aria-label="Go back"
      onClick={() => {
        goBack();
      }}
    >
      <ArrowLeft size={17} />
    </button>
  );
}

function ProductRouteLoading() {
  return (
    <main className="min-h-screen bg-[#F4F4F1] px-4 pb-28 pt-4">
      <div className="mx-auto max-w-6xl">
        <div className="mb-4">
          <ProductBackButton />
        </div>
        <div className="grid gap-4 md:grid-cols-[1.05fr_.95fr]">
          <div className="aspect-square animate-pulse rounded-[30px] bg-white md:aspect-[4/3]" />
          <div className="rounded-[30px] bg-white p-6">
            <div className="h-8 w-4/5 animate-pulse rounded bg-black/8" />
            <div className="mt-5 h-16 w-1/2 animate-pulse rounded bg-black/8" />
            <div className="mt-5 h-28 animate-pulse rounded-2xl bg-black/8" />
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ProductDetailPageClient({
  initialProduct = null,
  productId,
  bigDeal,
}: Props) {
  useEffect(() => {
    if (initialProduct) cacheProductForNavigation(initialProduct);
  }, [initialProduct]);

  const contentKey = productId || String(initialProduct?.id || 'route');
  if (bigDeal !== undefined) {
    return (
      <ProductDetailContent
        key={contentKey}
        initialProduct={initialProduct}
        productId={productId}
        bigDeal={bigDeal}
      />
    );
  }
  return <DealAwareProductDetail key={contentKey} initialProduct={initialProduct} productId={productId} />;
}

function DealAwareProductDetail({ initialProduct = null, productId }: Props) {
  const [bigDeal, setBigDeal] = useState(false);
  return (
    <>
      <Suspense fallback={null}>
        <ProductDealQuerySync onChange={setBigDeal} />
      </Suspense>
      <ProductDetailContent initialProduct={initialProduct} productId={productId} bigDeal={bigDeal} />
    </>
  );
}

function ProductDealQuerySync({ onChange }: { onChange: (value: boolean) => void }) {
  // Only query-dependent state waits for hydration. The product photo, title
  // and regular price can remain in the cached HTML for an immediate first paint.
  const searchParams = useSearchParams();
  const requested = searchParams.get('deal') === 'big';
  useEffect(() => onChange(requested), [requested, onChange]);
  return null;
}

function ProductDetailContent({
  initialProduct,
  productId,
  bigDeal,
}: Props) {
  const model = useProductDetail({ initialProduct, productId, bigDeal });
  const viewedTikTokProduct = useRef('');
  const {
    product,
    weeklyProducts,
    loading,
    activeImage,
    quantity,
    wished,
    videoOpen,
    added,
    nowTick,
    images,
    regularPrice,
    productOriginal,
    stock,
    rating,
    reviews,
    weeklyDeals,
    currentDeal,
    liveDeal,
    bigDealActive,
    dealPrice,
    normalForDeal,
    savingsAmount,
    currentPrice,
    maxQuantity,
    stockProgress,
    variantRows,
    variantModalOpen,
    variantMode,
    variantCheckLoading,
    variantCheckError,
    setActiveImage,
    setQuantity,
    setWished,
    setVideoOpen,
    addProduct,
    orderNow,
    buyWhatsApp,
    closeVariantSelector,
    confirmVariant,
  } = model;
  const safeDescription = product ? safeProductDescription(product) : '';

  useEffect(() => {
    if (!product || currentPrice <= 0) return;
    const productId = String(product.id || '').trim();
    if (!productId || viewedTikTokProduct.current === productId) return;

    trackTikTokEvent('ViewContent', {
      contents: [
        makeTikTokContent({
          id: productId,
          name: product.title || product.name || 'PrimeHub Product',
          category: product.category,
          price: currentPrice,
          quantity: 1,
        }),
      ],
      value: currentPrice,
      currency: 'PKR',
    });
    viewedTikTokProduct.current = productId;
  }, [product, currentPrice]);

  useEffect(() => {
    if (!product) return;
    const path = typeof window !== 'undefined' ? window.location.href : `/product/${product.id}`;
    rememberSalarProductHelpContext({
      productId: String(product.id),
      title: String(product.title || product.name || 'PrimeHub Product'),
      path,
      imageUrl: images[activeImage] || images[0] || String(product.imageUrl || product.image || ''),
      price: currentPrice,
      originalPrice: normalForDeal,
      stock,
      category: String(product.category || ''),
      source: 'product-page',
    });
  }, [product, images, activeImage, currentPrice, normalForDeal, stock]);

  if (loading) return <ProductRouteLoading />;

  // If a fresh background read fails but we already have a server/navigation
  // product, keep the usable product visible. A real missing product is still
  // handled because product remains null.
  if (!product) {
    return (
      <main className="relative flex min-h-screen items-center justify-center bg-[#F4F4F1] px-5">
        <div className="absolute left-4 top-4">
          <ProductBackButton />
        </div>
        <div className="w-full max-w-sm rounded-[28px] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-black/5">
            <ShoppingBag size={22} className="text-black/35" />
          </div>
          <h1 className="mt-4 text-lg font-black">Product not found</h1>
          <p className="mt-1 text-xs leading-5 text-black/45">
            This deal may have been removed or is no longer available.
          </p>
          <BackHomeLink className="mt-5 inline-flex rounded-full bg-[#14140F] px-5 py-3 text-[10px] font-black text-white">
            Back to Home
          </BackHomeLink>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F4F4F1] pb-28">
      <DealConfetti liveDeal={liveDeal} />

      <div className="mx-auto max-w-6xl">
        <header className="sticky top-0 z-30 flex items-center justify-between bg-[#F4F4F1]/92 px-3 py-3 backdrop-blur md:px-5">
          <ProductBackButton />
          <span className="text-[10px] font-black uppercase tracking-[0.24em] text-black/40">
            PrimeHub Product
          </span>
          <div className="flex items-center gap-2">
            <ProductShareButton
              productId={product.id}
              title={product.title}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
            />
            <button
              type="button"
              onClick={() => setWished((value) => !value)}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm"
              aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart
                size={17}
                className={wished ? 'text-[#E1352B]' : 'text-[#14140F]'}
                fill={wished ? 'currentColor' : 'none'}
              />
            </button>
          </div>
        </header>

        <div className="grid gap-5 px-3 md:grid-cols-[1.04fr_.96fr] md:px-5 md:pt-3">
          <ProductHero
            product={product}
            images={images}
            activeImage={activeImage}
            savingsAmount={savingsAmount}
            liveDeal={liveDeal}
            bigDealActive={bigDealActive}
            onImageChange={setActiveImage}
            onVideoOpen={() => setVideoOpen(true)}
          />

          <section className="rounded-[30px] border border-black/7 bg-white p-4 shadow-sm sm:p-6 md:p-7">
            <div className="overflow-hidden rounded-2xl border border-[#E1352B]/15 bg-[#E1352B]/[0.04]">
              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="flex items-center gap-2 text-[10px] font-black text-[#E1352B]">
                  <span>⚡</span>
                  {stock > 0
                    ? '🔥 Selling Fast! Popular item.'
                    : 'Stock is limited — check availability before ordering.'}
                </span>
                <span className="shrink-0 text-[8px] font-black uppercase tracking-wider text-black/35">
                  Limited
                </span>
              </div>
              {stock > 0 && (
                <div className="h-1.5 bg-black/5">
                  <div
                    className="h-full rounded-full bg-[#E1352B] transition-[width] duration-500"
                    style={{ width: `${stockProgress}%` }}
                  />
                </div>
              )}
            </div>

            <ProductPricing
              product={product}
              rating={rating}
              reviews={reviews}
              currentDeal={currentDeal}
              activeDeal={liveDeal && !currentDeal}
              liveDeal={liveDeal}
              dealPrice={dealPrice}
              regularPrice={regularPrice}
              productOriginal={productOriginal}
              normalForDeal={normalForDeal}
              savingsAmount={savingsAmount}
              afterPricing={
                <>
                  <ProductPurchasePanel
                    quantity={quantity}
                    maxQuantity={maxQuantity}
                    stock={stock}
                    currentPrice={currentPrice}
                    liveDeal={liveDeal}
                    added={added}
                    onQuantityChange={setQuantity}
                    onOrderNow={orderNow}
                    onAddProduct={addProduct}
                    checkingOptions={variantCheckLoading}
                    onWhatsApp={buyWhatsApp}
                  />
                  {variantCheckError ? <p role="alert" className="mt-2 rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{variantCheckError}</p> : null}

                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { icon: <PackageCheck size={16} />, label: 'Cash on Delivery' },
                      { icon: <Truck size={16} />, label: 'Fast Delivery' },
                      {
                        icon: <ShieldCheck size={16} />,
                        label: '100% Quality Guaranteed',
                      },
                      { icon: <RefreshCcw size={16} />, label: 'Easy Returns' },
                    ].map((benefit) => (
                      <div
                        key={benefit.label}
                        className="flex min-h-[68px] flex-col items-center justify-center gap-1 rounded-2xl bg-[#F4F4F1] px-2 text-center"
                      >
                        <span className="text-[#0F6A5F]">{benefit.icon}</span>
                        <span className="text-[8px] font-black leading-3 text-black/55">
                          {benefit.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  {safeDescription && (
                    <div className="mt-5">
                      <h2 className="text-xs font-black uppercase tracking-[0.15em]">
                        About this product
                      </h2>
                      <p className="mt-2 whitespace-pre-line text-xs leading-5 text-black/55">
                        {safeDescription}
                      </p>
                    </div>
                  )}
                </>
              }
            />
          </section>
        </div>
      </div>

      <ProductBelowFold
        productId={product.id}
        weeklyDeals={weeklyDeals}
        weeklyProducts={weeklyProducts}
        nowTick={nowTick}
      />
      <ProductVideoModal
        product={product}
        open={videoOpen}
        onClose={() => setVideoOpen(false)}
      />
      <VariantSelectorBottomSheet
        product={product}
        rows={variantRows}
        open={variantModalOpen}
        mode={variantMode}
        quantity={quantity}
        currentPrice={currentPrice}
        originalPrice={normalForDeal}
        preferredImage={images[activeImage] || images[0] || ''}
        onClose={closeVariantSelector}
        onConfirm={confirmVariant}
      />
    </main>
  );
}

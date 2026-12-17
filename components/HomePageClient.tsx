"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import Header from "@/components/home/HomeHeader";
import HomeCollections from "@/components/home/HomeCollections";
import { HomeProductEditProvider } from "@/components/home/HomeProductEditProvider";
import HomeCategoryDealsLazy from "@/components/home/HomeCategoryDealsLazy";
import HomeGlassOfferRail from "@/components/home/HomeGlassOfferRail";
import {
  HomePrimeSkills,
  HomeWholesaleVideos,
} from "@/components/home/HomeCommerceRails";
import "./home/home.css";
import "./home/HomeFeatureRails.css";
import "./home/HomeCommerceRails.css";
import CategorySwiper from "@/components/CategorySwiper";
import NewArrivalsRail from "@/components/NewArrivalsRail";
import YouTubeGuide from "@/components/YouTubeGuide";
import HomeGuideVideo from "@/components/home/HomeGuideVideo";
import ShoppablePlayer from "@/components/home/ShoppablePlayer";
import PhotoSearch, { PhotoSearchBanner } from "@/components/home/PhotoSearch";
import SkillsShowcase, {
  type PageSettings as PrimeSkillsPageSettings,
  type SkillItem,
} from "@/components/SkillsShowcase";
import HomePrimeFamilyLazy from "@/components/home/HomePrimeFamilyLazy";
import Footer from "@/components/Footer";
import {
  cacheCatalogForNavigation,
  cacheProductForNavigation,
} from "@/lib/productNavigationCache";
import { useKeptHomeCover } from "@/lib/homeKeep";
import { SettingsProvider } from "@/lib/useSettings";
import type {
  Category,
  Product as SharedProduct,
  SiteSettings,
  Weekday,
} from "@/lib/types";
import type { Product } from "@/components/shop/ShopTypes";
import { CATALOG_REFRESH_EVENT } from "@/lib/catalogRefreshSignal";
import { fetchPublicStorefront, invalidatePublicStorefront } from "@/lib/storefrontClient";
import { HomeVisitProvider } from '@/lib/useVisitProductOrder';
import { isDedicatedDealProduct } from "@/lib/glassOffers";

type Props = {
  visitSeed: number | null;
  previousFirst: Record<string, string>;
  initialProducts: Product[];
  initialCatalogDeferred: boolean;
  initialCategories: Category[];
  initialSettings: Partial<SiteSettings>;
  initialWeekday: Weekday;
  initialSkills: SkillItem[];
  initialSkillsPage: Partial<PrimeSkillsPageSettings> | null;
};

const RECOVERY_DELAYS_MS = [0];
// 15 min (was 5): fewer catalog downloads per open tab on the Vercel Hobby plan.
const BACKGROUND_REFRESH_INTERVAL_MS = 15 * 60_000;
const VISIBLE_REFRESH_MIN_GAP_MS = 5 * 60_000;

export default function HomePageClient({
  visitSeed,
  previousFirst,
  initialProducts,
  initialCatalogDeferred,
  initialCategories,
  initialSettings,
  initialWeekday,
  initialSkills,
  initialSkillsPage,
}: Props) {
  const [selectedMaxPrice, setSelectedMaxPrice] = useState<number | null>(null);
  const [wholesaleSelected, setWholesaleSelected] = useState(false);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [recoveringCatalog, setRecoveringCatalog] = useState(
    initialProducts.length === 0,
  );
  const catalogUnavailable = products.length === 0;
  const lastCatalogRefreshRef = useRef(initialProducts.length > 0 ? Date.now() : 0);
  const keptHome = useKeptHomeCover();

  useEffect(() => {
    // Always open every horizontal homepage rail at its real first item.
    // Some mobile browsers restore nested scroll positions after hydration,
    // and several lower rails mount a little later. Re-assert the left edge
    // briefly, but stop immediately once the shopper touches/swipes.
    const selector =
      ".home-content .home-week-grid, .home-content .home-sale-home-frame .home-sale-products, " +
      ".home-content .home-commerce-rail, .home-content .home-two-row-rail, " +
      ".home-content .ph-live-scroll, .home-content .ph-live-tabs, " +
      ".home-content .snap-x";
    let interacted = false;
    const markInteracted = () => { interacted = true; };
    const reset = () => {
      if (interacted) return;
      document.querySelectorAll<HTMLElement>(selector).forEach((rail) => {
        if (rail.scrollLeft !== 0) rail.scrollLeft = 0;
      });
    };

    window.addEventListener("pointerdown", markInteracted, { passive: true });
    window.addEventListener("touchstart", markInteracted, { passive: true });
    window.addEventListener("wheel", markInteracted, { passive: true });

    const timers = [0, 80, 220, 500, 900].map((delay) =>
      window.setTimeout(reset, delay),
    );
    const frame = window.requestAnimationFrame(reset);
    const root = document.querySelector(".home-content");
    let mutationFrame: number | null = null;
    const scheduleReset = () => {
      if (interacted || mutationFrame !== null) return;
      mutationFrame = window.requestAnimationFrame(() => {
        mutationFrame = null;
        reset();
      });
    };
    const observer = root ? new MutationObserver(scheduleReset) : null;
    observer?.observe(root as Node, { childList: true, subtree: true });
    const stopObserver = window.setTimeout(() => observer?.disconnect(), 1200);

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.clearTimeout(stopObserver);
      window.cancelAnimationFrame(frame);
      if (mutationFrame !== null) window.cancelAnimationFrame(mutationFrame);
      observer?.disconnect();
      window.removeEventListener("pointerdown", markInteracted);
      window.removeEventListener("touchstart", markInteracted);
      window.removeEventListener("wheel", markInteracted);
    };
  }, []);

  useEffect(() => {
    setProducts(initialProducts);
    setCategories(initialCategories);
    setRecoveringCatalog(initialProducts.length === 0);

    let cancelled = false;
    let needsFullCatalog = initialCatalogDeferred || initialProducts.length === 0;
    let deferredRefreshTimer: number | null = null;
    async function refreshCatalog(force = false) {
      if (!force && Date.now() - lastCatalogRefreshRef.current < BACKGROUND_REFRESH_INTERVAL_MS) return;
      try {
        for (const delay of RECOVERY_DELAYS_MS) {
          if (delay > 0)
            await new Promise((resolve) => window.setTimeout(resolve, delay));
          if (cancelled) return;

          try {
            const response = await fetchPublicStorefront('catalog');
            if (!response.ok) continue;
            const data = await response.json();
            const nextProducts = Array.isArray(data?.products)
              ? (data.products as Product[])
              : [];
            const nextCategories = Array.isArray(data?.categories)
              ? (data.categories as Category[])
              : [];

            if (nextProducts.length > 0) {
              if (cancelled) return;
              setProducts(nextProducts);
              setCategories(nextCategories);
              lastCatalogRefreshRef.current = Date.now();
              needsFullCatalog = false;
              if (deferredRefreshTimer !== null) {
                window.clearTimeout(deferredRefreshTimer);
                deferredRefreshTimer = null;
              }
              return;
            }
          } catch (error) {
            console.warn("Homepage catalog refresh attempt failed", error);
          }
        }
      } finally {
        if (!cancelled) setRecoveringCatalog(false);
      }
    }

    // Empty seeds recover immediately; compact seeds fetch the full catalog
    // just after the first paint so off-screen product records do not bloat HTML.
    if (initialProducts.length === 0) void refreshCatalog(true);

    // Keep an already-open storefront synchronized with Admin/Bot catalog writes.
    const homeIsOpen = () => window.location.pathname === '/';
    // Ship the first-screen rail seed in HTML, then fetch the complete catalog
    // after the initial paint so mobile images and controls are not blocked by
    // serializing hundreds of off-screen product records into the first response.
    deferredRefreshTimer = needsFullCatalog
      ? window.setTimeout(() => void refreshCatalog(true), 1200)
      : null;
    const refreshTimer = window.setInterval(() => {
      // Home stays mounted under other pages so its pictures do not reload.
      // That hidden copy must not keep asking the catalog API.
      if (!homeIsOpen() || document.visibilityState !== 'visible') return;
      void refreshCatalog();
    }, BACKGROUND_REFRESH_INTERVAL_MS);
    let lastVisibleRefresh = Date.now();
    const refreshWhenVisible = () => {
      if (!homeIsOpen() || document.visibilityState !== 'visible') return;
      // Switching tabs back and forth must not re-download the catalog every time.
      if (Date.now() - lastVisibleRefresh < VISIBLE_REFRESH_MIN_GAP_MS) return;
      lastVisibleRefresh = Date.now();
      void refreshCatalog(needsFullCatalog);
    };
    const refreshAfterAdminWrite = () => {
      invalidatePublicStorefront('catalog');
      void refreshCatalog(true);
    };
    const refreshFromStorage = (event: StorageEvent) => {
      if (event.key === CATALOG_REFRESH_EVENT) refreshAfterAdminWrite();
    };
    const catalogChannel = typeof BroadcastChannel !== "undefined"
      ? new BroadcastChannel(CATALOG_REFRESH_EVENT)
      : null;
    if (catalogChannel) catalogChannel.onmessage = refreshAfterAdminWrite;
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener(CATALOG_REFRESH_EVENT, refreshAfterAdminWrite);
    window.addEventListener("storage", refreshFromStorage);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    return () => {
      cancelled = true;
      if (deferredRefreshTimer !== null) window.clearTimeout(deferredRefreshTimer);
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener(CATALOG_REFRESH_EVENT, refreshAfterAdminWrite);
      window.removeEventListener("storage", refreshFromStorage);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      catalogChannel?.close();
    };
  }, [initialProducts, initialCategories, initialCatalogDeferred]);

  useEffect(() => {
    cacheCatalogForNavigation(products, categories);
  }, [products, categories]);

  const handleStorefrontClickCapture = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target as Element | null;
    const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
    if (!anchor) return;

    const url = new URL(anchor.href, window.location.origin);
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/product/")) return;

    const encodedProductId = url.pathname.slice("/product/".length).split("/")[0] || "";
    const productId = decodeURIComponent(encodedProductId);
    const selectedProduct = products.find((product) => product.id === productId);
    if (selectedProduct) cacheProductForNavigation(selectedProduct);

  };

  const regularProducts = useMemo(() => products.filter((product) => !isDedicatedDealProduct(product, initialSettings.glassDealShowcase)), [products, initialSettings.glassDealShowcase]);

  const selectPrice = (amount: number | null) => {
    setSelectedMaxPrice(amount);
    setWholesaleSelected(false);
  };

  const selectWholesale = () => {
    setSelectedMaxPrice(null);
    setWholesaleSelected((selected) => !selected);
  };

  return (
    <HomeVisitProvider seed={visitSeed} previous={previousFirst}>
    <SettingsProvider initialSettings={initialSettings}>
    <HomeProductEditProvider>
      <div ref={keptHome.frameRef} className="relative" data-ph-home-frame="1">
      <div
        className="home-storefront"
        data-ph-home-root="1"
        data-ph-home-live="1"
        style={keptHome.covering ? { opacity: 0, position: 'relative', zIndex: 2 } : undefined}
        onPointerDownCapture={handleStorefrontClickCapture}
        onClickCapture={handleStorefrontClickCapture}
      >
        <Header categories={categories} />
        <main className="home-content">
          <h1 className="sr-only">
            PrimeHubMall — Bangles, Jewellery &amp; Wholesale Deals
          </h1>
          <ShoppablePlayer products={regularProducts} categories={categories} />
          <PhotoSearch products={products} />
          <PhotoSearchBanner />
          <HomeGuideVideo mode="intro" />
          <CategorySwiper initialCategories={categories} liveUpdates={false} />
          <HomeGlassOfferRail products={products as SharedProduct[]} />
          {/* Buy One Get One section retired on Dec 16; those items move to Mega Deals. */}
          <NewArrivalsRail
            homeLayout
            initialProducts={regularProducts}
            liveUpdates={false}
          />
          <HomeWholesaleVideos />
          <HomePrimeSkills initialItems={initialSkills} />
          <HomeCategoryDealsLazy products={regularProducts} categories={categories} />
          <div id="discover-deals-section">
            {(selectedMaxPrice !== null || wholesaleSelected) && (
              <div className="home-filter-status">
                <span>
                  {wholesaleSelected
                    ? "Wholesale products"
                    : `Products under Rs. ${selectedMaxPrice}`}
                </span>
                <button
                  className="home-add"
                  onClick={() => {
                    setSelectedMaxPrice(null);
                    setWholesaleSelected(false);
                  }}
                >
                  Clear filter
                </button>
              </div>
            )}
            {catalogUnavailable ? (
              <section className="mt-8 px-4 pb-6">
                <div className="rounded-[24px] border border-black/8 bg-white px-5 py-7 text-center shadow-sm">
                  <p className="text-[9px] font-black uppercase tracking-[0.18em] text-[#B7791F]">
                    Discover Deals
                  </p>
                  <h2 className="mt-1 text-xl font-black tracking-tight">
                    {recoveringCatalog
                      ? "Loading current products…"
                      : "Products are refreshing"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-5 text-black/50">
                    {recoveringCatalog
                      ? "We are reconnecting to the live catalog. This should only take a moment."
                      : "Our live catalog is temporarily refreshing. You can still browse today's deals or contact PrimeHubMall support for a product."}
                  </p>
                  {!recoveringCatalog ? (
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                      <Link
                        href="/deals"
                        className="rounded-full bg-[#14140F] px-4 py-2.5 text-[10px] font-black uppercase tracking-[0.08em] text-white"
                      >
                        View Today&apos;s Deals
                      </Link>
                      <a
                        href="https://wa.me/923238878009"
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full bg-[#25D366] px-4 py-2.5 text-[10px] font-black uppercase tracking-[0.08em] text-white"
                      >
                        Ask on WhatsApp
                      </a>
                    </div>
                  ) : null}
                </div>
              </section>
            ) : null}
          </div>
          <div id="home-prime-family" className="scroll-mt-20">
            <div id="prime-family-dashboard" className="scroll-mt-20">
              <HomePrimeFamilyLazy initialSettings={initialSettings as Record<string, unknown>} />
            </div>
          </div>
          <HomeCollections
            products={regularProducts}
            categories={categories}
            verticalHome
            onSelect={selectPrice}
            onWholesaleSelect={selectWholesale}
          />
          <SkillsShowcase
            embedded
            initialItems={initialSkills}
            initialPage={initialSkillsPage}
          />
        </main>
        <YouTubeGuide />
        <Footer onWholesaleSelect={selectWholesale} />
      </div>
      </div>
    </HomeProductEditProvider>
    </SettingsProvider>
    </HomeVisitProvider>
  );
}

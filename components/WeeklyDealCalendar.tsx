'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Check, Clock3, LockKeyhole, ShoppingCart } from 'lucide-react';
import FastProductLink from '@/components/FastProductLink';
import { useCartStore } from '@/lib/cartStore';
import { getVerifiedDealProduct } from '@/lib/verifiedDealProduct';
import { weeklyCartPrice } from '@/lib/weeklyCartPrice';
import { WEEKDAY_LABELS, countdownParts, dealTiming } from '@/lib/weeklyDealUtils';
import type { Product, WeeklyDeal } from '@/lib/types';

function money(value: number) { return `Rs. ${Number(value || 0).toLocaleString()}`; }
function discount(dealPrice: number, regularPrice: number) { if (regularPrice <= 0 || dealPrice <= 0 || dealPrice >= regularPrice) return 0; return Math.round(((regularPrice - dealPrice) / regularPrice) * 100); }
function getDealImageUrl(deal: any) { if (!deal) return '/placeholder.png'; const product = deal.product || deal; return product.images?.[0]?.url || product.images?.[0] || product.imageUrl || product.image || deal.imageUrl || deal.image || deal.images?.[0]?.url || deal.images?.[0] || '/placeholder.png'; }

type Props = { weeklyDeals: WeeklyDeal[]; weeklyProducts: Record<string, Product>; nowTick: number | null };

export default function WeeklyDealCalendar({ weeklyDeals, weeklyProducts, nowTick }: Props) {
  const addItem = useCartStore((state) => state.addItem);
  const openVariantModal = useCartStore((state) => state.openVariantModal);
  const [addedId, setAddedId] = useState<string | null>(null);
  const [checkingId, setCheckingId] = useState('');
  const [dealError, setDealError] = useState('');
  const [liveTick, setLiveTick] = useState<number | null>(null);
  useEffect(() => {
    if (nowTick !== null) return;
    const tick = () => setLiveTick(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [nowTick]);
  const currentTick = nowTick ?? liveTick;
  const addDeal = async (deal: WeeklyDeal) => {
    if (checkingId || !deal.productId) return;
    setCheckingId(deal.id);
    setDealError('');
    try {
      const item = await getVerifiedDealProduct(deal.productId);
      const { price, comparison, live: itemLive } = weeklyCartPrice(deal, item);
      if (price <= 0) throw new Error('Deal price is unavailable.');
      const image = getDealImageUrl({ product: item, ...deal });
      const priced = { ...item, price, originalPrice: comparison, image, imageUrl: image,
        ...(itemLive ? { dealDay: deal.day } : {}) };
      if (openVariantModal(priced, 'cart')) return;
      addItem({ id: item.id, productId: item.id,
        name: String(item.title || item.name || deal.title),
        price, originalPrice: comparison, image, imageUrl: image,
        dealDay: itemLive ? deal.day : undefined });
      setAddedId(deal.id);
      window.setTimeout(() => setAddedId(null), 1200);
    } catch (error) {
      setDealError(error instanceof Error ? error.message : 'Could not verify deal options.');
    } finally { setCheckingId(''); }
  };

  return (
    <section className="mx-auto mt-8 max-w-6xl px-3 md:px-5">
      {dealError && <p role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-xs font-bold text-red-700">{dealError}</p>}
      <div className="rounded-[30px] border border-black/7 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex items-end justify-between gap-3">
          <div><p className="text-[9px] font-black uppercase tracking-[0.22em] text-[#E1352B]">Weekly Deal Calendar</p><h2 className="mt-1 text-2xl font-black">🔥 Explore All Weekly Deals</h2><p className="mt-1 text-[10px] font-bold text-black/40">All seven days, one premium deal destination.</p></div>
          <Link href="/weekly-deals" className="shrink-0 text-[9px] font-black uppercase tracking-wider text-[#0F6A5F]">View all</Link>
        </div>
        <div className="mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-visible touch-pan-x touch-pan-y cursor-grab active:cursor-grabbing overscroll-x-contain scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {weeklyDeals.map((deal) => {
            const item = weeklyProducts[deal.productId];
            const displayImage = getDealImageUrl({ product: item, ...deal });
            const normal = Number(item?.price || deal.originalPrice || 0);
            const dealP = Number(deal.dealPrice || 0);
            const itemTiming = currentTick !== null ? dealTiming(deal.day, new Date(currentTick)) : null;
            const itemLive = Boolean(itemTiming?.isLive);
            const itemCountdown = itemTiming && currentTick !== null ? countdownParts(itemTiming.unlockAt.getTime() - currentTick) : null;
            const itemSave = discount(dealP, normal);
            const stock = item?.stock ?? 10;
            const canAdd = Boolean(item && dealP > 0 && stock > 0);
            return (
              <div key={deal.id} className="group w-[210px] shrink-0 snap-start overflow-hidden rounded-[22px] border border-black/8 bg-[#FCFCFA] transition hover:-translate-y-0.5 hover:shadow-md sm:w-[235px]">
                <FastProductLink productId={deal.productId} product={item} className="block">
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#F4F4F1]">
                    {displayImage !== '/placeholder.png' ? <Image src={displayImage} alt={deal.title} fill unoptimized sizes="(max-width: 640px) 210px, 235px" className="object-cover transition duration-300 group-hover:scale-[1.03]" onError={(event) => { event.currentTarget.src = '/placeholder.png'; }} /> : <div className="flex h-full items-center justify-center text-[9px] font-bold text-black/25">No image</div>}
                    <span className={`pointer-events-none absolute left-2 top-2 rounded-full px-2 py-1 text-[7px] font-black uppercase ${itemLive ? 'bg-[#E1352B] text-white' : 'bg-white/95 text-black'}`}>{itemLive ? '⚡ LIVE TODAY' : `🔒 ${WEEKDAY_LABELS[deal.day]}`}</span>
                  </div>
                </FastProductLink>
                <FastProductLink productId={deal.productId} product={item} className="block">
                  <div className="p-3"><p className="text-[8px] font-black uppercase tracking-[0.16em] text-[#0F6A5F]">{WEEKDAY_LABELS[deal.day]} Deal</p><h3 className="mt-1 line-clamp-2 min-h-[36px] text-sm font-black">{item?.title || (item as any)?.name || deal.title}</h3><div className="mt-2 flex flex-wrap items-baseline gap-2"><span className="font-[family-name:var(--font-mono)] text-base font-black text-[#E1352B]">{money(dealP)}</span>{normal > dealP && <span className="text-[9px] font-bold text-black/35 line-through">{money(normal)}</span>}</div>{itemSave > 0 && <p className="mt-1 text-[8px] font-black text-[#0F6A5F]">SAVE {itemSave}% • {money(normal - dealP)} off</p>}<div className="mt-2 flex items-center gap-1 text-[8px] font-bold text-black/40">{itemLive ? <Clock3 size={10} /> : <LockKeyhole size={10} />}{itemLive ? `Ends in ${itemCountdown ? `${itemCountdown.hours.toString().padStart(2, '0')}:${itemCountdown.minutes.toString().padStart(2, '0')}:${itemCountdown.seconds.toString().padStart(2, '0')}` : '—'}` : `Unlocks ${WEEKDAY_LABELS[deal.day]}`}</div></div>
                </FastProductLink>
                <button type="button" onClick={(event) => { event.stopPropagation(); addDeal(deal); }} disabled={!deal.productId || dealP <= 0 || checkingId === deal.id} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#14140F] px-3 py-3 text-[9px] font-black text-white transition hover:bg-[#0F6A5F] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40" aria-label={canAdd ? `Add ${deal.title} to cart` : 'Deal out of stock'}>{addedId === deal.id ? <Check size={13} /> : <ShoppingCart size={13} />}{addedId === deal.id ? 'ADDED' : stock <= 0 ? 'OUT OF STOCK' : '🛒 ADD TO CART'}</button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

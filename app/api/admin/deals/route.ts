import { admin } from '@/lib/adminRoute';
import { dealItems, mainSettings } from '@/lib/deals';
import { FormError, saveSetting } from '@/lib/products';
import { refreshStore } from '@/lib/store';

export const runtime = 'nodejs';

export type Deal = { productId: string; price: number; was: number };

export const GET = admin(async () => {
  const main = await mainSettings();
  const deals = dealItems(main).map((item): Deal => ({ productId: String(item.productId), price: Number(item.dealPrice) || 0, was: Number(item.referencePrice) || 0 }));
  return { enabled: main.glassDealShowcase?.enabled !== false, deals };
});

export const PUT = admin(async (request) => {
  const body = await request.json();
  const deals = new Map<string, Deal>();
  for (const deal of (Array.isArray(body.deals) ? body.deals : []) as Deal[]) {
    const price = Math.round(Number(deal.price));
    if (!deal.productId || !(price > 0)) throw new FormError('Har deal ki qeemat likhein.');
    deals.set(String(deal.productId), { productId: String(deal.productId), price, was: Math.max(0, Math.round(Number(deal.was) || 0)) });
  }
  const before = await mainSettings();
  await saveSetting('main', {
    ...before,
    glassDealShowcase: { heading: 'Mega Deals', collectionVersion: 2, priceAdjustmentNov17Complete: true, ...before.glassDealShowcase, enabled: body.enabled !== false, items: [...deals.values()].map((deal) => ({ productId: deal.productId, dealPrice: deal.price, referencePrice: deal.was })) },
  });
  refreshStore();
});

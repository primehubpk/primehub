import { admin } from '@/lib/adminRoute';
import { FormError, saveSetting, type Payload } from '@/lib/products';
import { refreshStore, settingRows } from '@/lib/store';

export const runtime = 'nodejs';

export type Deal = { productId: string; price: number; was: number };

const main = async () => ((await settingRows(['main'], true))[0]?.payload ?? {}) as Payload;

export const GET = admin(async () => {
  const show = (await main()).glassDealShowcase ?? {};
  const deals = (show.items ?? []).map((item: Payload): Deal => ({ productId: String(item.productId), price: Number(item.dealPrice) || 0, was: Number(item.referencePrice) || 0 }));
  return { enabled: show.enabled !== false, deals };
});

export const PUT = admin(async (request) => {
  const body = await request.json();
  const deals = new Map<string, Deal>();
  for (const deal of (Array.isArray(body.deals) ? body.deals : []) as Deal[]) {
    const price = Math.round(Number(deal.price));
    if (!deal.productId || !(price > 0)) throw new FormError('Har deal ki qeemat likhein.');
    deals.set(String(deal.productId), { productId: String(deal.productId), price, was: Math.max(0, Math.round(Number(deal.was) || 0)) });
  }
  const before = await main();
  await saveSetting('main', {
    ...before,
    glassDealShowcase: { heading: 'Mega Deals', collectionVersion: 2, priceAdjustmentNov17Complete: true, ...before.glassDealShowcase, enabled: body.enabled !== false, items: [...deals.values()].map((deal) => ({ productId: deal.productId, dealPrice: deal.price, referencePrice: deal.was })) },
  });
  refreshStore();
});

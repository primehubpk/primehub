import 'server-only';
import { type Payload, saveSetting } from './products';
import { settingRows } from './store';

/** One line of the Mega Deals as it is saved. Its price is the one the customer pays. */
export type DealItem = { productId?: string; dealPrice?: number; referencePrice?: number };

export const mainSettings = async () => ((await settingRows(['main'], true))[0]?.payload ?? {}) as Payload;
export const dealItems = (main: Payload): DealItem[] => (Array.isArray(main.glassDealShowcase?.items) ? main.glassDealShowcase.items : []);
export const saveDeals = (main: Payload, items: DealItem[]) => saveSetting('main', { ...main, glassDealShowcase: { ...main.glassDealShowcase, items } });

/** Changes the deal of this one product. False when it has none, so the price belongs on the product itself. */
export async function changeDeal(id: string, change: Partial<DealItem>) {
  const main = await mainSettings();
  const items = dealItems(main);
  const has = main.glassDealShowcase?.enabled !== false && items.some((item) => String(item.productId) === id && Number(item.dealPrice) > 0);
  if (has) await saveDeals(main, items.map((item) => (String(item.productId) === id ? { ...item, ...change } : item)));
  return has;
}

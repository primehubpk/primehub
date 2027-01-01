import 'server-only';
import { imageToken } from './imageToken';
import { SITE_URL } from './site';
import { getStore } from './store';
import type { Card } from './types';

/** The product list that Meta ads read. Ids stay the same as before, so running ads keep matching. */
type FeedRow = Record<string, string>;

const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
const money = (value: number) => `${value} PKR`;

function row(card: Card): FeedRow {
  return {
    id: card.id,
    title: card.title.slice(0, 150),
    description: `${card.title}.${card.sizes.length ? ` Size ${card.sizes.join(', ')}.` : ''} Cash on delivery poore Pakistan mein.`,
    availability: card.stock > 0 ? 'in stock' : 'out of stock',
    condition: 'new',
    price: money(card.was || card.price),
    sale_price: card.was ? money(card.price) : '',
    link: `${SITE_URL}/product/${encodeURIComponent(card.id)}`,
    image_link: `${SITE_URL}/api/meta/catalog/image/${imageToken(card.id)}`,
    brand: 'PrimeHubMall',
    product_type: card.category,
    custom_label_0: 'retail',
    custom_label_1: card.category,
    custom_label_2: card.price <= 300 ? 'tak-300' : card.price <= 500 ? 'tak-500' : card.price <= 1000 ? 'tak-1000' : 'premium',
    custom_label_3: card.deal ? 'mega-deal' : '',
    custom_label_4: card.sizes.join('|'),
  };
}

export async function metaFeed() {
  try {
    const { cards } = await getStore();
    const rows = cards.map(row);
    const names = Object.keys(rows[0] ?? row({ id: '', title: '', category: '', price: 0, was: 0, deal: false, fresh: false, photo: '', ratio: 1, sizes: [], options: [], stock: 0, addedAt: '', facts: { pack: '', count: '', material: '', colors: '', use: '', box: '' } }));
    const head = names.map(cell).join(',');
    const csv = [head, ...rows.map((item) => names.map((name) => cell(item[name])).join(','))].join('\r\n');
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'inline; filename="primehubmall-meta-products.csv"',
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch {
    return new Response('Product feed is not available right now.\n', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

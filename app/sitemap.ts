import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { getStore } from '@/lib/store';

export const revalidate = 21600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { cards, categories } = await getStore();
  return [
    ...['', '/shop', '/deals', '/dekhein', '/contact', '/return-policy', '/privacy-policy', '/terms'].map((path) => ({ url: `${SITE_URL}${path}` })),
    ...categories.filter((category) => category.count).map((category) => ({ url: `${SITE_URL}/category/${category.slug}`, changeFrequency: 'daily' as const })),
    ...cards.map((card) => ({ url: `${SITE_URL}/product/${encodeURIComponent(card.id)}`, images: [card.photo.replace(/&/g, '&amp;')], ...(Number.isNaN(Date.parse(card.addedAt)) ? {} : { lastModified: card.addedAt }) })),
  ];
}

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.primehubmall.com').replace(/\/+$/, '');
export const productPath = (id: string) => `/product/${encodeURIComponent(id)}`;

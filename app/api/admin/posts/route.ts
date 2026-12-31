import { readFile } from 'node:fs/promises';
import path from 'node:path';
import posts from '@/posts/posts.json';
import { admin } from '@/lib/adminRoute';
import { read } from '@/lib/db';
import { buildPayload, FormError, loadProducts, saveProducts, type ProductForm } from '@/lib/products';
import { shrinkPhoto, store } from '@/lib/r2';

export const runtime = 'nodejs';
export const maxDuration = 60;

type Post = Omit<ProductForm, 'photos' | 'hidden'> & { id: string; photos: string[] };
export type WaitingPost = { id: string; title: string; price: number; photo: string };

const all = posts as Post[];
const idOf = (post: Post) => `post-${post.id}`;

/** Prepared posts in posts/posts.json that are not on the site yet. */
export const GET = admin(async () => {
  if (!all.length) return { posts: [] };
  const live = new Set((await read<{ id: string }>('products', { select: 'id', id: 'like.post-*', limit: '1000' }, { service: true })).map((row) => row.id));
  return { posts: all.filter((post) => !live.has(idOf(post))).map((post): WaitingPost => ({ id: post.id, title: post.title, price: post.price, photo: `/posts/${post.photos[0]}` })) };
});

/** Puts one prepared post on the site: photos go to the photo store, then the product is saved. */
export const POST = admin(async (request) => {
  const { id } = await request.json();
  const post = all.find((item) => item.id === id);
  if (!post) throw new FormError('Ye post nahi mili.');
  const photos = [];
  for (const name of post.photos) {
    const file = await readFile(path.join(process.cwd(), 'public/posts', path.basename(name))).catch(() => { throw new FormError(`Photo nahi mili: ${name}`); });
    const small = await shrinkPhoto(file);
    const saved = await store('products', name, 'webp', small.data, 'image/webp');
    photos.push({ url: saved.url, width: small.width, height: small.height });
  }
  const [before] = await loadProducts([idOf(post)]);
  await saveProducts([{ id: idOf(post), payload: buildPayload({ ...post, photos, hidden: false }, before?.payload) }]);
});

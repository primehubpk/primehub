'use client';

import { useEffect, useState } from 'react';
import type { AdminProduct } from '@/app/api/admin/products/route';
import type { ProductForm } from '@/lib/products';
import { rupees } from '@/lib/text';
import { call, fewAtOnce, say, type UploadedPhoto, uploadPhoto } from './api';
import { counted, Notice } from './ui';

/**
 * Posts that Claude got ready from photos the owner sent in a chat. They wait on a branch of their own
 * in GitHub that Vercel never builds (docs/photos-inbox.md), so no photo is in the site. This browser
 * reads them there, makes them small and sends them to the photo store, like photos from his own phone.
 */
const AT = 'https://raw.githubusercontent.com/primehubpk/primehub/photos-inbox/';
type Post = Omit<ProductForm, 'photos' | 'hidden'> & { id: string; photos: string[] };
const idOf = (post: Post) => `post-${post.id}`;
const photoAt = (name: string) => `${AT}photos/${encodeURIComponent(name)}`;
const sound = (post: Partial<Post>): post is Post => /^[a-z0-9-]{3,60}$/.test(String(post?.id)) && typeof post.title === 'string' && Array.isArray(post.photos) && post.photos.length > 0;

export default function Inbox({ known, onDone }: { known: AdminProduct[]; onDone: (text: string) => void }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { fetch(`${AT}inbox.json`, { cache: 'no-cache' }).then((answer) => (answer.ok ? answer.json() : [])).then((list) => setPosts(Array.isArray(list) ? list.filter(sound) : [])).catch(() => undefined); }, []);
  const there = new Set(known.map((product) => product.id));
  const waiting = posts.filter((post) => !there.has(idOf(post)));
  if (!waiting.length) return null;

  const publish = async () => {
    setError('');
    const ready: ProductForm[] = [];
    let done = 0;
    setBusy(`0 / ${waiting.length} photos...`);
    await fewAtOnce(waiting, async (post) => {
      try {
        const photos: UploadedPhoto[] = [];
        for (const name of post.photos) {
          const file = await fetch(photoAt(name)).then((answer) => (answer.ok ? answer.blob() : Promise.reject(new Error(`Photo nahi mili: ${name}`))));
          photos.push(await uploadPhoto(file, name));
        }
        ready.push({ ...post, id: idOf(post), photos, hidden: false });
        done += 1;
        setBusy(`${done} / ${waiting.length} photos...`);
      } catch (problem) { setError(say(problem)); }
    });
    try {
      // In the order they were prepared, however fast each photo went.
      const order = new Map(waiting.map((post, index) => [idOf(post), index]));
      ready.sort((a, b) => order.get(a.id!)! - order.get(b.id!)!);
      for (let at = 0; at < ready.length; at += 60) await call('products', 'POST', { products: ready.slice(at, at + 60) });
      if (ready.length) onDone(`${counted(ready.length, 'product', 'products')} site par lag gaye.`);
    } catch (problem) { setError(say(problem)); }
    setBusy('');
  };
  return (
    <section aria-label="Taiyar posts" className="space-y-3 rounded-2xl bg-mor-wash p-4">
      <p className="font-bold">{waiting.length > 1 ? `${waiting.length} nayi posts taiyar hain` : 'Ek nayi post taiyar hai'}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- not in the photo store yet */}
      <ul className="no-bar flex gap-3 overflow-x-auto">{waiting.map((post) => <li key={post.id} className="w-24 shrink-0 text-sm"><img src={photoAt(post.photos[0])} alt={post.title} loading="lazy" className="aspect-square w-full rounded-lg bg-white object-contain" /><span className="line-clamp-2">{post.title}</span><strong>{rupees(post.price)}</strong></li>)}</ul>
      <Notice text={error} bad />
      <button type="button" className="btn w-full bg-mor text-white" disabled={Boolean(busy)} onClick={publish}>{busy || 'Site par lagayein'}</button>
    </section>
  );
}

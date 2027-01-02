import 'server-only';
import { revalidateTag, unstable_cache } from 'next/cache';
import { cache } from 'react';

const TAG = 'store';
const version = process.env.VERSION ?? '';

/**
 * A read that is kept for a while, in two copies. A save in the admin clears the first at once. The
 * second stays and stands in when the database does not answer, so a visitor never gets an empty or
 * broken shop. Within one page the same read happens once. What one version of the site kept is never
 * read by the next, whose cards may have another shape.
 */
export function kept<A extends string[], T>(work: (...args: A) => Promise<T>, key: string, revalidate = 3600) {
  const latest = unstable_cache(work, [key, version], { tags: [TAG], revalidate });
  const last = unstable_cache(work, [key, version, 'last'], { tags: ['last-good'], revalidate });
  return cache(async (...args: A): Promise<T> => {
    const [now, before] = await Promise.allSettled([latest(...args), last(...args)]);
    if (now.status === 'fulfilled') return now.value;
    if (before.status === 'fulfilled') return before.value;
    throw now.reason;
  });
}

export const refreshKept = () => revalidateTag(TAG, { expire: 0 });

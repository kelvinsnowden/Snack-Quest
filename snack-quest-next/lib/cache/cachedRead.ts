import 'server-only';

import { cache } from 'react';
import { revalidateTag, unstable_cache } from 'next/cache';
import { decodeFromCache, encodeForCache } from './firestoreCacheCodec';
import { PUBLIC_DATA_REVALIDATE_SECONDS, type CacheTag } from './tags';

/**
 * A Firestore read made at most once per request and once per
 * `revalidateSeconds` across all requests (§ Firestore read budget).
 *
 * Two layers, because they solve different problems. React's `cache()`
 * stops the layout, the page and its metadata each making the same read
 * in one render. `unstable_cache` is the Next.js data cache, shared by
 * every server instance, and is the layer that takes the read off the
 * next visitor's page view entirely.
 *
 * Arguments are part of the cache key, so `(businessId, packageId)` is
 * cached per box. Results go through `firestoreCacheCodec`, so a cached
 * copy has real Firestore Timestamps, exactly like a fresh read.
 *
 * For data an admin edits, the admin action that edits it must call
 * `invalidateCachedReads` with the same tag, which is how an edit shows
 * at once; `revalidateSeconds` is only the backstop. For figures that
 * are allowed to be a few minutes old (Admin's traffic numbers),
 * `revalidateSeconds` alone decides how fresh they are.
 */
export function cachedRead<Args extends (string | number | boolean)[], Result>(
  load: (...args: Args) => Promise<Result>,
  keyParts: string[],
  options: { tags: CacheTag[]; revalidateSeconds?: number },
): (...args: Args) => Promise<Result> {
  const acrossRequests = unstable_cache(async (...args: Args) => encodeForCache(await load(...args)), keyParts, {
    tags: options.tags,
    revalidate: options.revalidateSeconds ?? PUBLIC_DATA_REVALIDATE_SECONDS,
  });
  return cache(async (...args: Args): Promise<Result> => decodeFromCache<Result>(await acrossRequests(...args)));
}

/**
 * Drops every cached copy under `tags`, so the next read of that data
 * goes to Firestore. Called by the admin actions that edit it, after the
 * write has succeeded.
 *
 * `expire: 0`, not the stale-while-revalidate profile: someone who has
 * just saved a change and reloads the page should see the change, not
 * one more render of what they replaced.
 */
export function invalidateCachedReads(...tags: CacheTag[]): void {
  for (const tag of tags) {
    revalidateTag(tag, { expire: 0 });
  }
}

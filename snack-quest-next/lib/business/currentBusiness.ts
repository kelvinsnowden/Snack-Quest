import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { businessRepository } from '@/repositories/businessRepository';
import { getCurrentBusinessId } from './currentBusinessId';
import { CACHE_TAGS, PUBLIC_DATA_REVALIDATE_SECONDS } from '@/lib/cache/tags';
import type { Business } from '@/types';

/**
 * The public marketing site's one tenant lookup.
 *
 * Two layers of caching, because they solve different problems:
 *
 * `cache()` is per-request — it stops the header, footer and page body
 * of a single render each issuing their own Firestore read.
 *
 * `unstable_cache` is across requests, and that is the one that shows
 * up as speed (§ CTA responsiveness). The marketing layout is
 * `force-dynamic` because stock has to be live, so before this every
 * single page view — every tap on a CTA — paid a Firestore round trip
 * just to render the site name and WhatsApp number in the header.
 * Those change roughly never.
 *
 * Fifteen minutes, and tagged (§ Firestore read budget): saving Admin
 * settings invalidates the `business` tag, so an edit shows at once and
 * the TTL is only the backstop for a change made some other way.
 */
const loadBusiness = unstable_cache(
  async (businessId: string): Promise<Business | null> =>
    businessRepository.findById(businessId),
  ['marketing-current-business'],
  { revalidate: PUBLIC_DATA_REVALIDATE_SECONDS, tags: [CACHE_TAGS.business] },
);

export const getCurrentBusiness = cache(async (): Promise<Business | null> => {
  return loadBusiness(getCurrentBusinessId());
});

/**
 * The tags on data the public site reads through the Next.js data cache
 * (§ Firestore read budget).
 *
 * Every public page view used to read Firestore for things that change
 * when an admin edits them and at no other time: the business's
 * settings, the boxes, the FAQ, the snack photos, a feature flag. Each
 * of those reads now goes through `cachedRead` under one of these tags,
 * and the admin action that edits the data calls
 * `invalidateCachedReads` with the same tag, so an edit shows at once
 * while a page view costs no read at all.
 *
 * Plain constants, no server code, so a test or a client-safe module can
 * name a tag without importing Next's cache.
 */
export const CACHE_TAGS = {
  /** The business document: name, WhatsApp number, homepage content. */
  business: 'business',
  /** Package documents: the boxes, their prices, stock and photos, the Secret Santa boxes. */
  packages: 'packages',
  faqs: 'faqs',
  /** Snack items, for the homepage's photo slideshow. */
  snackItems: 'snack-items',
  /** Feature flags read on public pages and on every WhatsApp message. */
  featureFlags: 'feature-flags',
  /** Published reviews. */
  reviews: 'reviews',
  /** Admin analytics built from raw page views. */
  analytics: 'analytics',
} as const;

export type CacheTag = (typeof CACHE_TAGS)[keyof typeof CACHE_TAGS];

/**
 * How long a cached copy is used before the next request refreshes it:
 * one hour. Not how an edit reaches the site (the admin action
 * invalidates its tag at once), only the backstop for a change made some
 * other way, such as a seed script or a stock change from a paid order.
 *
 * An hour rather than minutes because the database's whole free
 * allowance is 50,000 reads a day, and a refresh of the public pages
 * reads every active box, FAQ, snack and published review.
 */
export const PUBLIC_DATA_REVALIDATE_SECONDS = 60 * 60;

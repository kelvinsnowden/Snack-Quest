import 'server-only';

import { cachedRead } from '@/lib/cache/cachedRead';
import { CACHE_TAGS } from '@/lib/cache/tags';
import { isOfferExpired } from '@/lib/packages/offerExpiry';
import { packageRepository } from '@/repositories/packageRepository';
import { faqRepository } from '@/repositories/faqRepository';
import { snackItemRepository } from '@/repositories/snackItemRepository';
import { featureFlagService } from '@/services/featureFlagService';
import { secretSantaService } from '@/services/secretSantaService';

/**
 * What the public pages read from Firestore, cached across requests
 * (§ Firestore read budget).
 *
 * Every one of these used to be a fresh query on every page view: the
 * homepage alone read every active box, every FAQ and every active snack
 * on each visit. Now each is read at most once per 15 minutes for the
 * whole site, and at once after an admin edits it (see `CACHE_TAGS`).
 *
 * Stock shown on a page may therefore be up to 15 minutes behind a paid
 * order. That is safe: starting a checkout reads the box afresh and
 * refuses a quantity that is no longer in stock, before any M-Pesa
 * prompt is sent.
 */

/** Active boxes, cheapest first, without the rescue offer or campaign boxes. */
export const getActivePackages = cachedRead(
  (businessId: string) => packageRepository.listActive(businessId),
  ['marketing-active-packages'],
  { tags: [CACHE_TAGS.packages] },
);

/** One box of this business, or null. */
export const getPackage = cachedRead(
  (businessId: string, packageId: string) => packageRepository.findById(businessId, packageId),
  ['marketing-package'],
  { tags: [CACHE_TAGS.packages] },
);

const getRescueOfferDocument = cachedRead(
  (businessId: string) => packageRepository.findRescueOffer(businessId),
  ['marketing-rescue-offer'],
  { tags: [CACHE_TAGS.packages] },
);

/**
 * The exit-intent rescue offer while it is on and unexpired. The expiry
 * is checked on every call, not when the copy was cached, so an offer
 * never outlives its deadline by the cache's 15 minutes.
 */
export async function getRescueOffer(businessId: string) {
  const found = await getRescueOfferDocument(businessId);
  if (!found || !found.data.isActive || isOfferExpired(found.data.offerExpiresAt)) {
    return null;
  }
  return found;
}

export const getActiveFaqs = cachedRead(
  (businessId: string) => faqRepository.listActive(businessId),
  ['marketing-active-faqs'],
  { tags: [CACHE_TAGS.faqs] },
);

/** Active snacks that have a photo, newest first. */
export const getSnacksWithImages = cachedRead(
  (businessId: string) => snackItemRepository.listWithImages(businessId),
  ['marketing-snacks-with-images'],
  { tags: [CACHE_TAGS.snackItems] },
);

/**
 * The two Secret Santa boxes. Creates their package documents the first
 * time, as `ensureBoxes` always has; after that, a page view reads none.
 */
export const getSecretSantaBoxes = cachedRead(
  (businessId: string) => secretSantaService.ensureBoxes(businessId),
  ['marketing-secret-santa-boxes'],
  { tags: [CACHE_TAGS.packages] },
);

/**
 * Whether a feature flag is on, for the flags public pages and every
 * WhatsApp message check. Switching a flag in Admin invalidates this at
 * once. Not for the money freezes (`b2c_disbursements_frozen` and the
 * creator freeze): the system sets those itself, outside Admin, so they
 * are always read fresh through `featureFlagService`.
 */
export const isFeatureEnabled = cachedRead(
  (businessId: string, key: string) => featureFlagService.isEnabled(businessId, key),
  ['feature-flag-enabled'],
  { tags: [CACHE_TAGS.featureFlags] },
);
